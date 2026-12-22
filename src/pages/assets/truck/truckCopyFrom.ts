import type { TruckAssetCopyFrom, TruckAssetRow } from '@/types';

export function buildTruckCopyFrom(truck: TruckAssetRow): TruckAssetCopyFrom {
  const e = truck.extra ?? {};
  const copyFrom: TruckAssetCopyFrom = {
    copyFromId: truck.id,
    name: truck.name,
    description: truck.description,
    truckType: e.truckType,
    makeModel: e.makeModel,
    model: e.model,
    year: e.year,
    capacityTons: e.capacityTons,
    boxType: e.boxType,
    boxLengthMm: e.boxLengthMm,
    boxWidthMm: e.boxWidthMm,
    boxHeightMm: e.boxHeightMm,
    boxVolumeM3: e.boxVolumeM3,
    tireSize: e.tireSize,
    baseLocation: e.baseLocation,
    region: e.region,
    notes: e.notes,
  };
  return copyFrom;
}
