import {
  DataType,
  MessageSecurityMode,
  OPCUACertificateManager,
  OPCUAServer,
  SecurityPolicy,
  Variant,
} from 'node-opcua'
import path from 'node:path'

/** Values exposed by the simulated curing PLC. */
export type CuringPlcSnapshot = {
  /** Current curing-cycle duration, in seconds. */
  cycleTimeSeconds: number
  /** Number of completed curing cycles. */
  cycleCount: number
  /** Whether the simulated machine is actively curing. */
  cycleActive: boolean
  /** Top mould temperature, in degrees Celsius. */
  mouldTopTemperatureC: number
  /** Bottom mould temperature, in degrees Celsius. */
  mouldBottomTemperatureC: number
  /** Bladder temperature, in degrees Celsius. */
  bladderTemperatureC: number
  /** Steam pressure, in bar. */
  steamPressureBar: number
  /** Bladder pressure, in bar. */
  bladderPressureBar: number
  /** Hydraulic oil temperature, in degrees Celsius. */
  hydraulicOilTemperatureC: number
  /** Clamp force, in kilonewtons. */
  clampForceKn: number
  /** Whether the safety-door interlock is closed. */
  doorInterlockClosed: boolean
  /** Current PLC alarm code. */
  alarmCode: string
  /** Simulated communication packet loss, as a percentage. */
  packetLossPercent: number
}

/** A key identifying a value exposed by the simulated PLC. */
export type CuringPlcTag = keyof CuringPlcSnapshot

type TagDefinition = {
  name: CuringPlcTag
  group: 'PLC' | 'Sensors' | 'Safety' | 'Communication'
  browseName: string
  dataType: DataType
  opcDataType: string
}

const tagDefinitions: TagDefinition[] = [
  {
    name: 'cycleTimeSeconds',
    group: 'PLC',
    browseName: 'CycleTimeSeconds',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'cycleCount',
    group: 'PLC',
    browseName: 'CycleCount',
    dataType: DataType.UInt32,
    opcDataType: 'UInt32',
  },
  {
    name: 'cycleActive',
    group: 'PLC',
    browseName: 'CycleActive',
    dataType: DataType.Boolean,
    opcDataType: 'Boolean',
  },
  {
    name: 'mouldTopTemperatureC',
    group: 'Sensors',
    browseName: 'MouldTopTemperatureC',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'mouldBottomTemperatureC',
    group: 'Sensors',
    browseName: 'MouldBottomTemperatureC',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'bladderTemperatureC',
    group: 'Sensors',
    browseName: 'BladderTemperatureC',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'steamPressureBar',
    group: 'Sensors',
    browseName: 'SteamPressureBar',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'bladderPressureBar',
    group: 'Sensors',
    browseName: 'BladderPressureBar',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'hydraulicOilTemperatureC',
    group: 'Sensors',
    browseName: 'HydraulicOilTemperatureC',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'clampForceKn',
    group: 'Sensors',
    browseName: 'ClampForceKn',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
  {
    name: 'doorInterlockClosed',
    group: 'Safety',
    browseName: 'DoorInterlockClosed',
    dataType: DataType.Boolean,
    opcDataType: 'Boolean',
  },
  {
    name: 'alarmCode',
    group: 'PLC',
    browseName: 'AlarmCode',
    dataType: DataType.String,
    opcDataType: 'String',
  },
  {
    name: 'packetLossPercent',
    group: 'Communication',
    browseName: 'PacketLossPercent',
    dataType: DataType.Double,
    opcDataType: 'Double',
  },
]

/** Connection details and shutdown handle for a running mock OPC UA server. */
export type MockCuringOpcUaServer = {
  /** URL clients can use to connect to the server. */
  endpointUrl: string
  /** OPC UA node IDs for each exposed PLC tag. */
  nodeIds: Record<CuringPlcTag, string>
  /** Stops the update timer and shuts down the OPC UA server. */
  stop: () => Promise<void>
}

/** Network and update settings for the mock OPC UA server. */
export type MockCuringOpcUaServerOptions = {
  /** TCP port to listen on. Defaults to `4840`. */
  port?: number
  /** Hostname advertised by the server. Defaults to `localhost`. */
  hostname?: string
  /** Snapshot update and minimum sampling interval, in milliseconds. Defaults to `1500`. */
  intervalMs?: number
}

function initialSnapshot(): CuringPlcSnapshot {
  return {
    cycleTimeSeconds: 420,
    cycleCount: 0,
    cycleActive: true,
    mouldTopTemperatureC: 171,
    mouldBottomTemperatureC: 170.5,
    bladderTemperatureC: 169,
    steamPressureBar: 18.2,
    bladderPressureBar: 18,
    hydraulicOilTemperatureC: 48,
    clampForceKn: 920,
    doorInterlockClosed: true,
    alarmCode: 'NORMAL',
    packetLossPercent: 0.4,
  }
}

function nextSnapshot(
  current: CuringPlcSnapshot,
  tick: number
): CuringPlcSnapshot {
  const pressureAlarm = tick % 23 === 0
  const temperatureAlarm = tick % 19 === 0
  const interlockAlarm = tick % 31 === 0
  const packetLossEvent = Math.random() < 0.08

  return {
    cycleTimeSeconds: Math.max(
      390,
      Math.min(455, current.cycleTimeSeconds + (Math.random() - 0.48) * 4.5)
    ),
    cycleCount: current.cycleCount + (tick % 28 === 0 ? 1 : 0),
    cycleActive: tick % 24 < 20,
    mouldTopTemperatureC:
      current.mouldTopTemperatureC + (Math.random() - 0.5) * 1.2,
    mouldBottomTemperatureC:
      current.mouldBottomTemperatureC + (Math.random() - 0.5) * 1.2,
    bladderTemperatureC:
      current.bladderTemperatureC + (Math.random() - 0.5) * 1.2,
    steamPressureBar:
      current.steamPressureBar +
      (pressureAlarm ? 2 : 0) +
      (Math.random() - 0.5) * 0.22,
    bladderPressureBar:
      current.bladderPressureBar +
      (pressureAlarm ? 2 : 0) +
      (Math.random() - 0.5) * 0.22,
    hydraulicOilTemperatureC:
      current.hydraulicOilTemperatureC + (Math.random() - 0.5) * 0.5,
    clampForceKn: current.clampForceKn + (Math.random() - 0.5) * 8,
    doorInterlockClosed: !interlockAlarm,
    alarmCode: pressureAlarm
      ? 'PRESSURE_DEVIATION'
      : temperatureAlarm
        ? 'TEMPERATURE_DEVIATION'
        : interlockAlarm
          ? 'DOOR_INTERLOCK'
          : 'NORMAL',
    packetLossPercent: packetLossEvent
      ? Math.min(12, current.packetLossPercent + 1.8 + Math.random() * 2)
      : Math.max(0.1, current.packetLossPercent - 0.35),
  }
}

/**
 * Returns a function that can be used to start and stop a PLC tag stream from sensors and PLCs.
 * Can be used as input to OPC UA server.
 * Can be used as mock when OPC UA servers cannot be started.
 */
const newSnapshotView = () => {
  let tick = 0
  const snapshot = initialSnapshot()

  let timer: NodeJS.Timeout
  let stopped = false

  return {
    getSnapshot: () => {
      console.log('getSnapshot called, returning snapshot:', snapshot)
      return snapshot
    },
    startTimer: (intervalMs = 1000) => {
      timer = setInterval(() => {
        tick += 1
        Object.assign(snapshot, nextSnapshot(snapshot, tick))
      }, intervalMs)
    },
    stopTimer: () => {
      if (stopped) return
      stopped = true
      if (timer) clearInterval(timer)
    },
  }
}

/**
 * Starts a simulated tyre-curing PLC and its OPC UA endpoint.
 * The server exposes its PLC tags beneath the `CURING-01` object and updates
 * their values at the configured interval.
 * The node names and ranges are representative demo data, not Apollo Tyres PLC
 * specifications.
 * @param options - Server network and update settings.
 * @returns The endpoint URL, tag node IDs, and a handle for stopping the server.
 */
export async function startMockCuringOpcUaServer({
  port = 4840,
  hostname = 'localhost',
  intervalMs = 1500,
}: MockCuringOpcUaServerOptions = {}): Promise<MockCuringOpcUaServer> {
  const serverCertificateManager = new OPCUACertificateManager({
    rootFolder: path.join(import.meta.dirname, 'pki/server'),
    // Set to false in production so only explicitly trusted client certs can connect
    automaticallyAcceptUnknownCertificate: false,
  })

  const server = new OPCUAServer({
    port,
    hostname,
    serverCertificateManager,
    // Restrict to signed/encrypted modes to force X.509 app authentication
    securityModes: [
      MessageSecurityMode.Sign,
      MessageSecurityMode.SignAndEncrypt,
    ],
    securityPolicies: [SecurityPolicy.Basic256Sha256],
    resourcePath: '/UA/CuringMachine',
    allowAnonymous: true,
  })

  await server.initialize()
  const addressSpace = server.engine.addressSpace
  if (!addressSpace) {
    throw new Error('OPC UA server did not initialize its address space')
  }

  const namespace = addressSpace.registerNamespace(
    'urn:cloudworx:tyre-curing:demo'
  )
  const machine = namespace.addObject({
    organizedBy: addressSpace.rootFolder.objects,
    browseName: 'CURING-01',
  })
  const groups = {
    PLC: namespace.addObject({ componentOf: machine, browseName: 'PLC' }),
    Sensors: namespace.addObject({
      componentOf: machine,
      browseName: 'Sensors',
    }),
    Safety: namespace.addObject({
      componentOf: machine,
      browseName: 'Safety',
    }),
    Communication: namespace.addObject({
      componentOf: machine,
      browseName: 'Communication',
    }),
  }

  const snapshotView = newSnapshotView()
  const nodeIds = {} as Record<CuringPlcTag, string>
  for (const tag of tagDefinitions) {
    console.log('nodeId =', `ns=${namespace.index};s=${tag.name}`)
    const node = namespace.addVariable({
      componentOf: groups[tag.group],
      nodeId: `ns=${namespace.index};s=${tag.name}`,
      browseName: tag.browseName,
      dataType: tag.opcDataType,
      minimumSamplingInterval: intervalMs,
      value: {
        get: () =>
          new Variant({
            dataType: tag.dataType,
            value: snapshotView.getSnapshot()[tag.name],
          }),
      },
    })
    nodeIds[tag.name] = node.nodeId.toString()
  }

  await server.start()
  snapshotView.startTimer(intervalMs)
  let stopped = false

  const endpointUrl = server.getEndpointUrl()
  console.log('Mock OPC UA Server is running at:', endpointUrl)

  return {
    endpointUrl: server.getEndpointUrl(),
    nodeIds,
    stop: async () => {
      if (stopped) return
      stopped = true
      snapshotView.stopTimer()
      await server.shutdown()
    },
  }
}
