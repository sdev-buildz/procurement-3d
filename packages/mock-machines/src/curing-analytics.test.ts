import { describe, expect, it } from 'vitest'
import { processCuringSnapshot } from './curing-analytics'
import type { CuringPlcSnapshot } from './opcUaServer'

const normalSnapshot: CuringPlcSnapshot = {
  cycleTimeSeconds: 420,
  cycleCount: 24,
  cycleActive: true,
  mouldTopTemperatureC: 171,
  mouldBottomTemperatureC: 170,
  bladderTemperatureC: 169,
  steamPressureBar: 18.2,
  bladderPressureBar: 18,
  hydraulicOilTemperatureC: 48,
  clampForceKn: 920,
  doorInterlockClosed: true,
  alarmCode: 'NORMAL',
  packetLossPercent: 0.4,
}

describe('processCuringSnapshot', () => {
  it('maps normal PLC readings to the existing telemetry contract', () => {
    const telemetry = processCuringSnapshot(normalSnapshot, 'CURING-02')

    expect(telemetry).toMatchObject({
      machineId: 'CURING-02',
      cycleTimeSeconds: 420,
      cycleCount: 24,
      cycleActive: true,
      mouldTopTemperatureC: 171,
      mouldBottomTemperatureC: 170,
      bladderTemperatureC: 169,
      steamPressureBar: 18.2,
      bladderPressureBar: 18,
      hydraulicOilTemperatureC: 48,
      clampForceKn: 920,
      doorInterlockClosed: true,
      alarmCode: 'NORMAL',
      cycleTimeMs: 420_000,
      cycleTimeVariationPercent: 0,
      alert: 'Normal',
      temperatureC: 170,
      pressureBar: 18,
      connectionState: 'connected',
    })
    expect(Number.isNaN(Date.parse(telemetry.timestamp))).toBe(false)
  })

  it('raises process and connection alerts from the sensor readings', () => {
    const telemetry = processCuringSnapshot({
      ...normalSnapshot,
      cycleTimeSeconds: 450,
      bladderPressureBar: 22,
      packetLossPercent: 9,
      alarmCode: 'PRESSURE_DEVIATION',
    })

    expect(telemetry).toMatchObject({
      alert: 'Pressure deviation',
      rootCause: 'Steam or bladder pressure outside the curing recipe range',
      pressureBar: 22,
      connectionState: 'reconnecting',
    })
  })

  it('reports an open safety interlock when no process alarm is active', () => {
    const telemetry = processCuringSnapshot({
      ...normalSnapshot,
      doorInterlockClosed: false,
    })

    expect(telemetry).toMatchObject({
      alert: 'Safety interlock open',
      rootCause: 'Curing machine safety-door interlock',
    })
  })
})
