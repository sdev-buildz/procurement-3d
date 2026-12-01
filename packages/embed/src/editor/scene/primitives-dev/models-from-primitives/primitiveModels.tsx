import type { ComponentProps } from 'react'
import type { EquipmentMeshes } from '../EquipmentMeshes'
import { CabinetModel, DriveModel, PanelModel } from './cabinets-and-drives'
import { TyreCuringModel } from './tyreCuringModel'

/**
 *  For the primitive models.
 */
export const PrimitiveModel = ({
  item,
  ghost,
  materialProps,
  curingTelemetry,
}: ComponentProps<typeof EquipmentMeshes>) => {
  const equipment = item.item
  const modelUrl = equipment.models[0]?.url ?? ''
  if (modelUrl !== '') return <></>

  if (equipment.name === 'drive') {
    return <DriveModel equipment={equipment} materialProps={materialProps} />
  }
  if (equipment.name === 'cabinet') {
    return <CabinetModel equipment={equipment} materialProps={materialProps} />
  }
  if (equipment.name === 'tyreCuring') {
    return (
      <TyreCuringModel
        equipment={equipment}
        materialProps={materialProps}
        {...(curingTelemetry !== undefined
          ? { telemetry: curingTelemetry }
          : {})}
      />
    )
  }
  return <PanelModel equipment={equipment} materialProps={materialProps} />
}
