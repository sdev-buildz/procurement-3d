import { connect } from 'mqtt'
import {
  AttributeIds,
  MessageSecurityMode,
  OPCUACertificateManager,
  OPCUAClient,
  SecurityPolicy,
  type ClientSession,
  type DataValue,
} from 'node-opcua'
import fs from 'node:fs'
import path from 'node:path'
import { processCuringSnapshot } from './curing-analytics'
import { waitForMqttConnection } from './mqtt-connection'
import {
  startMockCuringOpcUaServer,
  type CuringPlcSnapshot,
  type CuringPlcTag,
} from './opcUaServer'

const topic = 'machines/curing/telemetry'
const defaultIntervalMs = 1500

function readNumber(value: unknown, tag: CuringPlcTag): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`OPC UA tag ${tag} did not return a finite number`)
  }
  return value
}

function readBoolean(value: unknown, tag: CuringPlcTag): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`OPC UA tag ${tag} did not return a boolean`)
  }
  return value
}

function readString(value: unknown, tag: CuringPlcTag): string {
  if (typeof value !== 'string') {
    throw new Error(`OPC UA tag ${tag} did not return a string`)
  }
  return value
}

function getTagValue(dataValue: DataValue, tag: CuringPlcTag): unknown {
  if (!dataValue.statusCode.isGood()) {
    throw new Error(
      `OPC UA tag ${tag} returned bad status: ${dataValue.statusCode.toString()}`
    )
  }
  return dataValue.value.value
}

async function readCuringSnapshot(
  session: ClientSession,
  nodeIds: Record<CuringPlcTag, string>
): Promise<CuringPlcSnapshot> {
  const tags = Object.keys(nodeIds) as CuringPlcTag[]
  const values = await session.read(
    tags.map((tag) => ({
      nodeId: nodeIds[tag],
      attributeId: AttributeIds.Value,
    }))
  )
  if (values.length !== tags.length) {
    throw new Error(
      `OPC UA read returned ${values.length} values for ${tags.length} tags`
    )
  }

  const valueByTag = new Map<CuringPlcTag, unknown>()
  for (const [index, tag] of tags.entries()) {
    const dataValue = values[index]
    if (!dataValue) {
      throw new Error(`OPC UA read did not return tag ${tag}`)
    }
    valueByTag.set(tag, getTagValue(dataValue, tag))
  }

  const value = (tag: CuringPlcTag) => valueByTag.get(tag)
  return {
    cycleTimeSeconds: readNumber(value('cycleTimeSeconds'), 'cycleTimeSeconds'),
    cycleCount: readNumber(value('cycleCount'), 'cycleCount'),
    cycleActive: readBoolean(value('cycleActive'), 'cycleActive'),
    mouldTopTemperatureC: readNumber(
      value('mouldTopTemperatureC'),
      'mouldTopTemperatureC'
    ),
    mouldBottomTemperatureC: readNumber(
      value('mouldBottomTemperatureC'),
      'mouldBottomTemperatureC'
    ),
    bladderTemperatureC: readNumber(
      value('bladderTemperatureC'),
      'bladderTemperatureC'
    ),
    steamPressureBar: readNumber(value('steamPressureBar'), 'steamPressureBar'),
    bladderPressureBar: readNumber(
      value('bladderPressureBar'),
      'bladderPressureBar'
    ),
    hydraulicOilTemperatureC: readNumber(
      value('hydraulicOilTemperatureC'),
      'hydraulicOilTemperatureC'
    ),
    clampForceKn: readNumber(value('clampForceKn'), 'clampForceKn'),
    doorInterlockClosed: readBoolean(
      value('doorInterlockClosed'),
      'doorInterlockClosed'
    ),
    alarmCode: readString(value('alarmCode'), 'alarmCode'),
    packetLossPercent: readNumber(
      value('packetLossPercent'),
      'packetLossPercent'
    ),
  }
}

function waitForInterval(intervalMs: number, signal?: AbortSignal) {
  return new Promise<void>((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, intervalMs)
    signal?.addEventListener('abort', finish, { once: true })
    if (signal?.aborted) finish()
  })
}

/**
 * Starts the OPC UA simulator and gateway, processes PLC tags, then publishes
 * curing telemetry over MQTT.
 */
export async function startMachines(signal?: AbortSignal): Promise<void> {
  const port = Number(process.env['OPCUA_PORT'] ?? 4840)
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`Invalid OPCUA_PORT: ${process.env['OPCUA_PORT']}`)
  }
  const intervalMs = Number(
    process.env['MACHINE_INTERVAL_MS'] ?? defaultIntervalMs
  )
  if (!Number.isFinite(intervalMs) || intervalMs < 1) {
    throw new Error(
      `Invalid MACHINE_INTERVAL_MS: ${process.env['MACHINE_INTERVAL_MS']}`
    )
  }

  const opcUaServer = await startMockCuringOpcUaServer({
    port,
    hostname: process.env['OPCUA_HOSTNAME'] ?? 'localhost',
    intervalMs,
  })

  const clientCertificateManager = new OPCUACertificateManager({
    rootFolder: path.join(import.meta.dirname, 'pki/client'),
    automaticallyAcceptUnknownCertificate: false,
  })

  const opcUaClient = OPCUAClient.create({
    securityMode: MessageSecurityMode.SignAndEncrypt,
    securityPolicy: SecurityPolicy.Basic256Sha256,
    endpointMustExist: false,
    clientCertificateManager,
  })
  let opcUaConnected = false
  let session: ClientSession | undefined
  const mqttClient = connect({
    protocol: 'mqtts',
    host: process.env.MQTT_HOST ?? '127.0.0.1',
    port: Number(process.env.MQTT_PORT ?? 8883),
    ca: [
      fs.readFileSync(
        path.join(process.cwd(), '../injection-server/cert/ca.crt')
      ),
    ],
    cert: fs.readFileSync(path.join(process.cwd(), './cert/client.crt')),
    key: fs.readFileSync(path.join(process.cwd(), './cert/client.key')),
    rejectUnauthorized: true,
  })
  mqttClient.on('error', (error) => console.error('MQTT client error:', error))

  try {
    await opcUaClient.connect(opcUaServer.endpointUrl)
    opcUaConnected = true
    session = await opcUaClient.createSession()
    await waitForMqttConnection(mqttClient)

    while (!signal?.aborted) {
      await waitForInterval(intervalMs, signal)
      if (signal?.aborted) break
      const snapshot = await readCuringSnapshot(session, opcUaServer.nodeIds)

      const telemetry = processCuringSnapshot(snapshot)
      await new Promise<void>((resolve, reject) => {
        mqttClient.publish(
          topic,
          JSON.stringify(telemetry),
          { qos: 1 },
          (error) => (error ? reject(error) : resolve())
        )
      })
    }
  } finally {
    try {
      if (session) await opcUaClient.closeSession(session, true)
    } finally {
      try {
        if (opcUaConnected) await opcUaClient.disconnect()
      } finally {
        try {
          await new Promise<void>((resolve, reject) => {
            mqttClient.end(false, {}, (error) =>
              error ? reject(error) : resolve()
            )
          })
        } finally {
          await opcUaServer.stop()
        }
      }
    }
  }
}

const shutdown = new AbortController()
process.once('SIGINT', () => shutdown.abort())
process.once('SIGTERM', () => shutdown.abort())

startMachines(shutdown.signal).catch((error: unknown) => {
  console.error('Failed to collect and publish curing telemetry:', error)
  process.exitCode = 1
})
