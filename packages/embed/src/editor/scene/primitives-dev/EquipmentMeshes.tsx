import type { MeshLambertMaterialParameters } from 'three'
import type { LayoutItem } from '../../items'
import type { CuringTelemetry } from '../tyre-curing/TyreCuringTelemetry'
import { GlbModel } from './GlbModel'
import { PrimitiveModel } from './models-from-primitives/primitiveModels'

/** Renders the equipment item */
export function EquipmentMeshes({
  item,
  ghost,
  materialProps,
  curingTelemetry,
}: {
  item: LayoutItem
  ghost: boolean
  materialProps: MeshLambertMaterialParameters
  curingTelemetry?: CuringTelemetry | null
}) {
  const equipment = item.item
  const modelUrl = equipment.models[0]?.url ?? ''

  if (modelUrl === '') {
    return (
      <PrimitiveModel
        ghost={ghost}
        item={item}
        materialProps={materialProps}
        {...(curingTelemetry !== undefined ? { curingTelemetry } : {})}
      />
    )
  }

  return (
    <GlbModel
      models={equipment.models}
      equipment={equipment}
      isRoot={true}
      ghost={ghost}
    />
  )
}
