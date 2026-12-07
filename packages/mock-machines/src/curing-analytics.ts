import type { CuringTelemetry } from './curing-machine'
import type { CuringPlcSnapshot } from './opcUaServer'

const nominalCycleTimeSeconds = 420

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

/**
 * Converts PLC and sensor readings into the telemetry shape consumed downstream.
 * @param snapshot - Raw PLC and sensor readings for one curing cycle.
 * @param machineId - Identifier assigned to the curing machine.
 * @returns Telemetry enriched with derived analytics and connection status.
 */
export function processCuringSnapshot(
  snapshot: CuringPlcSnapshot,
  machineId = 'CURING-01'
): CuringTelemetry {
  const temperatureC =
    (snapshot.mouldTopTemperatureC +
      snapshot.mouldBottomTemperatureC +
      snapshot.bladderTemperatureC) /
    3
  const pressureBar = snapshot.bladderPressureBar
  const cycleTimeVariationPercent =
    (Math.abs(snapshot.cycleTimeSeconds - nominalCycleTimeSeconds) /
      nominalCycleTimeSeconds) *
    100
  const pressureDeviation = pressureBar < 16 || pressureBar > 20.5
  const temperatureDeviation = temperatureC < 168 || temperatureC > 174
  const activeAlarm =
    snapshot.alarmCode !== 'NORMAL' || !snapshot.doorInterlockClosed
  const highVariation = cycleTimeVariationPercent > 5

  const alert =
    snapshot.alarmCode === 'PRESSURE_DEVIATION' || pressureDeviation
      ? 'Pressure deviation'
      : snapshot.alarmCode === 'TEMPERATURE_DEVIATION' || temperatureDeviation
        ? 'Temperature deviation'
        : !snapshot.doorInterlockClosed ||
            snapshot.alarmCode === 'DOOR_INTERLOCK'
          ? 'Safety interlock open'
          : snapshot.packetLossPercent > 1
            ? 'Data quality warning'
            : highVariation
              ? 'Cycle-time drift'
              : 'Normal'

  const rootCause =
    alert === 'Pressure deviation'
      ? 'Steam or bladder pressure outside the curing recipe range'
      : alert === 'Temperature deviation'
        ? 'Mould or bladder temperature outside the curing recipe range'
        : alert === 'Safety interlock open'
          ? 'Curing machine safety-door interlock'
          : alert === 'Data quality warning'
            ? 'PLC communication packet loss'
            : alert === 'Cycle-time drift'
              ? 'Cycle time deviated from the nominal curing recipe'
              : 'No active fault'

  const oeePercent = clamp(
    91 -
      snapshot.packetLossPercent * 0.55 -
      (highVariation ? 3 : 0) -
      (activeAlarm ? 4 : 0),
    68,
    96
  )
  const machineHealthPercent = clamp(
    97 -
      snapshot.packetLossPercent * 0.8 -
      (activeAlarm ? 4 : 0) -
      (pressureDeviation || temperatureDeviation ? 3 : 0),
    72,
    99
  )

  return {
    machineId,
    timestamp: new Date().toISOString(),
    ...snapshot,
    cycleTimeMs: Math.round(snapshot.cycleTimeSeconds * 1000),
    cycleTimeVariationPercent: Number(cycleTimeVariationPercent.toFixed(1)),
    alert,
    rootCause,
    oeePercent: Number(oeePercent.toFixed(1)),
    machineHealthPercent: Number(machineHealthPercent.toFixed(1)),
    temperatureC: Number(temperatureC.toFixed(1)),
    pressureBar: Number(pressureBar.toFixed(2)),
    packetLossPercent: Number(snapshot.packetLossPercent.toFixed(1)),
    connectionState:
      snapshot.packetLossPercent >= 8
        ? 'reconnecting'
        : snapshot.packetLossPercent > 1
          ? 'degraded'
          : 'connected',
  }
}
