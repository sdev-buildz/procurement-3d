import type { MeshLambertMaterialParameters } from 'three'
import type { ItemType } from '../../../items'

/**
 * Tyre curing equipment.
 */
export const TyreCuringModel = ({
  equipment,
  materialProps,
}: {
  equipment: ItemType
  materialProps: MeshLambertMaterialParameters
}) => (
  <group>
    <mesh position={[0, 0.12, 0]} receiveShadow>
      <boxGeometry args={[equipment.width, 0.24, equipment.depth]} />
      <meshLambertMaterial {...materialProps} />
    </mesh>
    <mesh position={[-equipment.width * 0.38, equipment.height * 0.5, 0]}>
      <boxGeometry
        args={[0.18, equipment.height * 0.82, equipment.depth * 0.82]}
      />
      <meshLambertMaterial {...materialProps} />
    </mesh>
    <mesh position={[equipment.width * 0.38, equipment.height * 0.5, 0]}>
      <boxGeometry
        args={[0.18, equipment.height * 0.82, equipment.depth * 0.82]}
      />
      <meshLambertMaterial {...materialProps} />
    </mesh>
    <mesh position={[0, equipment.height * 0.88, 0]}>
      <boxGeometry
        args={[equipment.width * 0.92, 0.22, equipment.depth * 0.82]}
      />
      <meshLambertMaterial color='#7a8790' />
    </mesh>
    <mesh
      position={[0, equipment.height * 0.48, 0]}
      rotation={[Math.PI / 2, 0, 0]}
    >
      <torusGeometry args={[equipment.width * 0.28, 0.16, 16, 32]} />
      <meshLambertMaterial
        color='#171b1d'
        emissive='#4a3218'
        emissiveIntensity={0.25}
      />
    </mesh>
    <mesh position={[0, equipment.height * 0.48, equipment.depth * 0.44]}>
      <boxGeometry args={[equipment.width * 0.42, 0.11, 0.08]} />
      <meshLambertMaterial color='#d8dde0' />
    </mesh>
    {[-0.16, 0.16].map((offset) => (
      <mesh
        key={offset}
        position={[offset, equipment.height * 0.49, equipment.depth * 0.49]}
      >
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshLambertMaterial
          color='#69d7bd'
          emissive='#69d7bd'
          emissiveIntensity={1.8}
        />
      </mesh>
    ))}
  </group>
)
