import { gql, type TypedDocumentNode } from '@apollo/client'
import { useSubscription } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import type { LayoutItem } from '../../items'

/**
 * Telemetry data from the tyre curing machine.
 */
export type CuringTelemetry = {
  machineId: string
  timestamp: string
  cycleTimeSeconds?: number
  cycleCount?: number
  cycleActive?: boolean
  mouldTopTemperatureC?: number
  mouldBottomTemperatureC?: number
  bladderTemperatureC?: number
  steamPressureBar?: number
  bladderPressureBar?: number
  hydraulicOilTemperatureC?: number
  clampForceKn?: number
  doorInterlockClosed?: boolean
  alarmCode?: string
  packetLossPercent: number
  cycleTimeMs: number
  cycleTimeVariationPercent: number
  alert: string
  rootCause: string
  oeePercent: number
  machineHealthPercent: number
  temperatureC: number
  pressureBar: number
  connectionState: 'connected' | 'degraded' | 'reconnecting'
}

const curingTelemetryStorageKey = 'ce-curing-telemetry-v1'
const maxCuringTelemetryHistory = 1000

function isCuringTelemetry(value: unknown): value is CuringTelemetry {
  if (typeof value !== 'object' || value === null) return false
  const telemetry = value as Record<string, unknown>
  return (
    typeof telemetry.machineId === 'string' &&
    typeof telemetry.timestamp === 'string' &&
    Number.isFinite(Date.parse(telemetry.timestamp)) &&
    (telemetry.cycleTimeSeconds === undefined ||
      typeof telemetry.cycleTimeSeconds === 'number') &&
    (telemetry.cycleCount === undefined ||
      typeof telemetry.cycleCount === 'number') &&
    (telemetry.cycleActive === undefined ||
      typeof telemetry.cycleActive === 'boolean') &&
    (telemetry.mouldTopTemperatureC === undefined ||
      typeof telemetry.mouldTopTemperatureC === 'number') &&
    (telemetry.mouldBottomTemperatureC === undefined ||
      typeof telemetry.mouldBottomTemperatureC === 'number') &&
    (telemetry.bladderTemperatureC === undefined ||
      typeof telemetry.bladderTemperatureC === 'number') &&
    (telemetry.steamPressureBar === undefined ||
      typeof telemetry.steamPressureBar === 'number') &&
    (telemetry.bladderPressureBar === undefined ||
      typeof telemetry.bladderPressureBar === 'number') &&
    (telemetry.hydraulicOilTemperatureC === undefined ||
      typeof telemetry.hydraulicOilTemperatureC === 'number') &&
    (telemetry.clampForceKn === undefined ||
      typeof telemetry.clampForceKn === 'number') &&
    (telemetry.doorInterlockClosed === undefined ||
      typeof telemetry.doorInterlockClosed === 'boolean') &&
    (telemetry.alarmCode === undefined ||
      typeof telemetry.alarmCode === 'string') &&
    typeof telemetry.cycleTimeMs === 'number' &&
    typeof telemetry.cycleTimeVariationPercent === 'number' &&
    typeof telemetry.alert === 'string' &&
    typeof telemetry.rootCause === 'string' &&
    typeof telemetry.oeePercent === 'number' &&
    typeof telemetry.machineHealthPercent === 'number' &&
    typeof telemetry.temperatureC === 'number' &&
    typeof telemetry.pressureBar === 'number' &&
    typeof telemetry.packetLossPercent === 'number' &&
    (telemetry.connectionState === 'connected' ||
      telemetry.connectionState === 'degraded' ||
      telemetry.connectionState === 'reconnecting')
  )
}

function readCuringTelemetryHistory(): CuringTelemetry[] {
  if (typeof window === 'undefined') return []
  try {
    const stored = window.localStorage.getItem(curingTelemetryStorageKey)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every(isCuringTelemetry)) {
      throw new Error('Stored curing telemetry history has an invalid format')
    }
    return parsed.slice(-maxCuringTelemetryHistory)
  } catch (error) {
    console.error('Unable to load local curing telemetry history', error)
    return []
  }
}

const defaultCuringTelemetry: CuringTelemetry = {
  machineId: 'CURING-01',
  timestamp: new Date().toISOString(),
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
  cycleTimeMs: 420000,
  cycleTimeVariationPercent: 1.8,
  alert: 'Normal',
  rootCause: 'No active fault',
  oeePercent: 91.2,
  machineHealthPercent: 96.4,
  temperatureC: 171,
  pressureBar: 18.2,
  connectionState: 'connected',
}

const curingTelemetrySubscription = gql`
  subscription CuringTelemetry {
    curingTelemetry {
      machineId
      timestamp
      cycleTimeSeconds
      cycleCount
      cycleActive
      mouldTopTemperatureC
      mouldBottomTemperatureC
      bladderTemperatureC
      steamPressureBar
      bladderPressureBar
      hydraulicOilTemperatureC
      clampForceKn
      doorInterlockClosed
      alarmCode
      cycleTimeMs
      cycleTimeVariationPercent
      alert
      rootCause
      oeePercent
      machineHealthPercent
      temperatureC
      pressureBar
      packetLossPercent
      connectionState
    }
  }
` as TypedDocumentNode<{ curingTelemetry: CuringTelemetry }>

/**
 * Renders telemetry metrics on top of the canvas, for the tyre curing plant, showing the latest metrics and allowing replay of historical data.
 */
export const TyreCuringTelemetry = ({
  itemsDisplayed: items,
  onTelemetryChange,
}: {
  itemsDisplayed: LayoutItem[]
  onTelemetryChange?: (telemetry: CuringTelemetry) => void
}) => {
  const curingItems = items.filter((item) => item.item.name === 'tyreCuring')
  const [telemetryHistory, setTelemetryHistory] = useState(
    readCuringTelemetryHistory
  )
  const [replayIndex, setReplayIndex] = useState<number | null>(null)
  const [isReplayPlaying, setIsReplayPlaying] = useState(false)
  const { data: curingData } = useSubscription(curingTelemetrySubscription, {
    skip: curingItems.length === 0,
    fetchPolicy: 'network-only',
  })
  const latestTelemetry = telemetryHistory.at(-1) ?? defaultCuringTelemetry
  const selectedTelemetry =
    replayIndex === null
      ? latestTelemetry
      : (telemetryHistory[replayIndex] ?? latestTelemetry)
  const telemetry = selectedTelemetry

  // Keep the 3D part tooltips on the same live or replayed snapshot as this panel.
  useEffect(() => {
    onTelemetryChange?.(telemetry)
  }, [onTelemetryChange, telemetry])

  useEffect(() => {
    const received = curingData?.curingTelemetry
    if (!received) return
    setTelemetryHistory((history) => {
      if (
        history.some(
          (entry) =>
            entry.machineId === received.machineId &&
            entry.timestamp === received.timestamp
        )
      ) {
        return history
      }
      return [...history, received]
        .sort(
          (first, second) =>
            Date.parse(first.timestamp) - Date.parse(second.timestamp)
        )
        .slice(-maxCuringTelemetryHistory)
    })
  }, [curingData])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(
        curingTelemetryStorageKey,
        JSON.stringify(telemetryHistory)
      )
    } catch (error) {
      console.error('Unable to save local curing telemetry history', error)
    }
  }, [telemetryHistory])

  useEffect(() => {
    if (!isReplayPlaying || replayIndex === null) return
    if (replayIndex >= telemetryHistory.length - 1) {
      setIsReplayPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setReplayIndex(replayIndex + 1), 1000)
    return () => window.clearTimeout(timer)
  }, [isReplayPlaying, replayIndex, telemetryHistory.length])

  return (
    <section
      className='ce-curing-metrics'
      aria-label='Tyre curing plant metrics'
    >
      <header>
        <div>
          <span className={`ce-metric-status ${telemetry.connectionState}`} />
          <strong>{telemetry.machineId}</strong>
        </div>
        <small>{telemetry.connectionState}</small>
      </header>
      <div className='ce-curing-metric-grid'>
        <article>
          <small>Cycle-time variation</small>
          <strong>{telemetry.cycleTimeVariationPercent.toFixed(1)}%</strong>
          <span>{Math.round(telemetry.cycleTimeMs / 1000)}s / cycle</span>
        </article>
        <article className={telemetry.alert === 'Normal' ? '' : 'is-alert'}>
          <small>Alert & root cause</small>
          <strong>{telemetry.alert}</strong>
          <span>{telemetry.rootCause}</span>
        </article>
        <article>
          <small>OEE</small>
          <strong>{telemetry.oeePercent.toFixed(1)}%</strong>
          <span>{telemetry.packetLossPercent.toFixed(1)}% packet loss</span>
        </article>
        <article>
          <small>Machine health</small>
          <strong>{telemetry.machineHealthPercent.toFixed(1)}%</strong>
          <span>
            {telemetry.temperatureC.toFixed(1)} C /{' '}
            {telemetry.pressureBar.toFixed(1)} bar
          </span>
        </article>
      </div>
      <div className='ce-replay-controls'>
        <div className='ce-replay-actions'>
          <button
            type='button'
            onClick={() => {
              if (isReplayPlaying) {
                setIsReplayPlaying(false)
                return
              }
              if (
                replayIndex === null ||
                replayIndex >= telemetryHistory.length - 1
              ) {
                setReplayIndex(0)
              }
              setIsReplayPlaying(telemetryHistory.length > 1)
            }}
            disabled={telemetryHistory.length < 2}
          >
            {isReplayPlaying
              ? 'Pause'
              : replayIndex === null ||
                  replayIndex >= telemetryHistory.length - 1
                ? 'Replay'
                : 'Resume'}
          </button>
          <button
            type='button'
            onClick={() => {
              setIsReplayPlaying(false)
              setReplayIndex(null)
            }}
            disabled={replayIndex === null}
          >
            Live
          </button>
          <time dateTime={telemetry.timestamp}>
            {new Date(telemetry.timestamp).toLocaleString()}
          </time>
        </div>
        <input
          aria-label='Replay telemetry timeline'
          type='range'
          min={0}
          max={Math.max(telemetryHistory.length - 1, 0)}
          value={
            replayIndex === null
              ? Math.max(telemetryHistory.length - 1, 0)
              : Math.min(replayIndex, telemetryHistory.length - 1)
          }
          disabled={telemetryHistory.length < 2}
          onChange={(event) => {
            setIsReplayPlaying(false)
            setReplayIndex(Number(event.currentTarget.value))
          }}
        />
      </div>
    </section>
  )
}
