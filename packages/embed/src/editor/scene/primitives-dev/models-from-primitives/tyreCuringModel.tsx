import { Html } from '@react-three/drei'
import { useState, type ReactNode } from 'react'
import type { MeshLambertMaterialParameters } from 'three'
import type { ItemType } from '../../../items'
import type { CuringTelemetry } from '../../tyre-curing/TyreCuringTelemetry'

type CuringTag =
  | 'cycleTimeSeconds'
  | 'cycleCount'
  | 'cycleActive'
  | 'mouldTopTemperatureC'
  | 'mouldBottomTemperatureC'
  | 'bladderTemperatureC'
  | 'steamPressureBar'
  | 'bladderPressureBar'
  | 'hydraulicOilTemperatureC'
  | 'clampForceKn'
  | 'doorInterlockClosed'
  | 'alarmCode'
  | 'packetLossPercent'

// Keep these paths aligned with the machine's OPC UA browse names.
const tagPaths: Record<CuringTag, string> = {
  cycleTimeSeconds: 'CURING-01/PLC/CycleTimeSeconds',
  cycleCount: 'CURING-01/PLC/CycleCount',
  cycleActive: 'CURING-01/PLC/CycleActive',
  mouldTopTemperatureC: 'CURING-01/Sensors/MouldTopTemperatureC',
  mouldBottomTemperatureC: 'CURING-01/Sensors/MouldBottomTemperatureC',
  bladderTemperatureC: 'CURING-01/Sensors/BladderTemperatureC',
  steamPressureBar: 'CURING-01/Sensors/SteamPressureBar',
  bladderPressureBar: 'CURING-01/Sensors/BladderPressureBar',
  hydraulicOilTemperatureC: 'CURING-01/Sensors/HydraulicOilTemperatureC',
  clampForceKn: 'CURING-01/Sensors/ClampForceKn',
  doorInterlockClosed: 'CURING-01/Safety/DoorInterlockClosed',
  alarmCode: 'CURING-01/PLC/AlarmCode',
  packetLossPercent: 'CURING-01/Communication/PacketLossPercent',
}

function formatTagValue(value: string | number | boolean): string {
  if (typeof value === 'boolean') return value ? 'ON' : 'OFF'
  if (typeof value === 'number') {
    return Number.isInteger(value) ? `${value}` : value.toFixed(1)
  }
  return value
}

function TaggablePart({
  position,
  tags,
  children,
}: {
  position: [number, number, number]
  tags: Array<{ name: CuringTag; value: string | number | boolean }>
  children: ReactNode
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <group
      position={position}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      {children}
      {hovered ? (
        <Html
          position={[0, 0.18, 0]}
          center
          className='ce-plc-tag-anchor'
          pointerEvents='none'
          zIndexRange={[40, 0]}
        >
          <div className='ce-plc-tag-tooltip'>
            {tags.map(({ name, value }) => (
              <div key={name}>
                <span>{tagPaths[name]}</span>
                <strong>{formatTagValue(value)}</strong>
              </div>
            ))}
          </div>
        </Html>
      ) : null}
    </group>
  )
}

/**
 * Tyre curing press with PLC-tagged machine components.
 */
export const TyreCuringModel = ({
  equipment,
  materialProps,
  telemetry,
}: {
  equipment: ItemType
  materialProps: MeshLambertMaterialParameters
  telemetry?: CuringTelemetry | null
}) => {
  const tagValues: Record<CuringTag, string | number | boolean> = {
    cycleTimeSeconds: telemetry?.cycleTimeSeconds ?? 420,
    cycleCount: telemetry?.cycleCount ?? 0,
    cycleActive: telemetry?.cycleActive ?? true,
    mouldTopTemperatureC: telemetry?.mouldTopTemperatureC ?? 171,
    mouldBottomTemperatureC: telemetry?.mouldBottomTemperatureC ?? 170.5,
    bladderTemperatureC: telemetry?.bladderTemperatureC ?? 169,
    steamPressureBar: telemetry?.steamPressureBar ?? 18.2,
    bladderPressureBar: telemetry?.bladderPressureBar ?? 18,
    hydraulicOilTemperatureC: telemetry?.hydraulicOilTemperatureC ?? 48,
    clampForceKn: telemetry?.clampForceKn ?? 920,
    doorInterlockClosed: telemetry?.doorInterlockClosed ?? true,
    alarmCode: telemetry?.alarmCode ?? 'NORMAL',
    packetLossPercent: telemetry?.packetLossPercent ?? 0.4,
  }
  const darkSteel: MeshLambertMaterialParameters = {
    color: '#59666d',
  }
  const lightSteel: MeshLambertMaterialParameters = {
    color: '#9aa5aa',
  }

  return (
    <group>
      <TaggablePart
        position={[0, 0.12, 0]}
        tags={[
          {
            name: 'hydraulicOilTemperatureC',
            value: tagValues.hydraulicOilTemperatureC,
          },
        ]}
      >
        <mesh receiveShadow castShadow>
          <boxGeometry args={[equipment.width, 0.24, equipment.depth]} />
          <meshLambertMaterial {...darkSteel} />
        </mesh>
      </TaggablePart>

      {[-0.88, 0.88].map((x) =>
        [-0.62, 0.62].map((z) => (
          <TaggablePart
            key={`foot-${x}-${z}`}
            position={[x, 0.18, z]}
            tags={[{ name: 'clampForceKn', value: tagValues.clampForceKn }]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.26, 0.12, 0.24]} />
              <meshLambertMaterial {...darkSteel} />
            </mesh>
          </TaggablePart>
        ))
      )}

      {[-0.86, 0.86].map((x) =>
        [-0.58, 0.58].map((z) => (
          <TaggablePart
            key={`column-${x}-${z}`}
            position={[x, 1.32, z]}
            tags={[{ name: 'clampForceKn', value: tagValues.clampForceKn }]}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.16, 2.3, 0.16]} />
              <meshLambertMaterial {...materialProps} />
            </mesh>
          </TaggablePart>
        ))
      )}

      <TaggablePart
        position={[0, 2.52, 0]}
        tags={[
          {
            name: 'mouldTopTemperatureC',
            value: tagValues.mouldTopTemperatureC,
          },
          { name: 'cycleActive', value: tagValues.cycleActive },
        ]}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry
            args={[equipment.width * 0.88, 0.32, equipment.depth * 0.78]}
          />
          <meshLambertMaterial {...darkSteel} />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[0, 0.65, 0]}
        tags={[
          {
            name: 'mouldBottomTemperatureC',
            value: tagValues.mouldBottomTemperatureC,
          },
        ]}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.56, 0.18, 1.16]} />
          <meshLambertMaterial {...lightSteel} />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[0, 2.25, 0]}
        tags={[
          {
            name: 'mouldTopTemperatureC',
            value: tagValues.mouldTopTemperatureC,
          },
        ]}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.56, 0.18, 1.16]} />
          <meshLambertMaterial {...lightSteel} />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[0, 1.46, 0]}
        tags={[
          {
            name: 'bladderTemperatureC',
            value: tagValues.bladderTemperatureC,
          },
          {
            name: 'bladderPressureBar',
            value: tagValues.bladderPressureBar,
          },
        ]}
      >
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.58, 0.17, 16, 40]} />
          <meshLambertMaterial
            color='#171b1d'
            emissive='#4a3218'
            emissiveIntensity={0.25}
          />
        </mesh>
      </TaggablePart>

      {[-0.46, 0.46].map((x) => (
        <TaggablePart
          key={`hydraulic-${x}`}
          position={[x, 1.95, 0]}
          tags={[
            { name: 'clampForceKn', value: tagValues.clampForceKn },
            {
              name: 'hydraulicOilTemperatureC',
              value: tagValues.hydraulicOilTemperatureC,
            },
          ]}
        >
          <mesh castShadow>
            <cylinderGeometry args={[0.13, 0.16, 0.54, 16]} />
            <meshLambertMaterial {...darkSteel} />
          </mesh>
          <mesh position={[0, -0.36, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.22, 12]} />
            <meshLambertMaterial {...lightSteel} />
          </mesh>
        </TaggablePart>
      ))}

      <TaggablePart
        position={[0.94, 1.25, 0.7]}
        tags={[
          { name: 'cycleActive', value: tagValues.cycleActive },
          { name: 'cycleCount', value: tagValues.cycleCount },
          { name: 'cycleTimeSeconds', value: tagValues.cycleTimeSeconds },
          { name: 'alarmCode', value: tagValues.alarmCode },
        ]}
      >
        <mesh castShadow>
          <boxGeometry args={[0.34, 0.82, 0.42]} />
          <meshLambertMaterial {...darkSteel} />
        </mesh>
        <mesh position={[0, 0.08, 0.218]}>
          <boxGeometry args={[0.24, 0.26, 0.025]} />
          <meshLambertMaterial
            color='#15272d'
            emissive='#16473f'
            emissiveIntensity={0.5}
          />
        </mesh>
        <mesh position={[0, -0.22, 0.23]}>
          <boxGeometry args={[0.2, 0.07, 0.04]} />
          <meshLambertMaterial color='#69d7bd' />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[0, 0.92, 0.88]}
        tags={[
          {
            name: 'doorInterlockClosed',
            value: tagValues.doorInterlockClosed,
          },
        ]}
      >
        <mesh castShadow>
          <boxGeometry args={[1.42, 0.74, 0.06]} />
          <meshLambertMaterial color='#68757b' transparent opacity={0.42} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[0.025, 0.72, 0.03]} />
          <meshLambertMaterial color='#e8a94b' />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[-0.76, 0.43, -0.5]}
        tags={[
          {
            name: 'hydraulicOilTemperatureC',
            value: tagValues.hydraulicOilTemperatureC,
          },
          { name: 'clampForceKn', value: tagValues.clampForceKn },
        ]}
      >
        <mesh castShadow>
          <boxGeometry args={[0.54, 0.38, 0.48]} />
          <meshLambertMaterial {...darkSteel} />
        </mesh>
        <mesh position={[0, 0.23, -0.13]}>
          <cylinderGeometry args={[0.055, 0.055, 0.28, 12]} />
          <meshLambertMaterial color='#c8a05b' />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[0, 2.88, 0]}
        tags={[
          {
            name: 'packetLossPercent',
            value: tagValues.packetLossPercent,
          },
        ]}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.28, 12]} />
          <meshLambertMaterial {...darkSteel} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <sphereGeometry args={[0.13, 16, 12]} />
          <meshLambertMaterial
            color='#69d7bd'
            emissive='#69d7bd'
            emissiveIntensity={1.8}
          />
        </mesh>
      </TaggablePart>

      <TaggablePart
        position={[0.7, 0.42, -0.52]}
        tags={[
          {
            name: 'steamPressureBar',
            value: tagValues.steamPressureBar,
          },
        ]}
      >
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.58, 12]} />
          <meshLambertMaterial {...lightSteel} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.04, 16]} />
          <meshLambertMaterial color='#d8dde0' />
        </mesh>
      </TaggablePart>
    </group>
  )
}
