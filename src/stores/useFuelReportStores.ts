import type { FuelFill, FuelTank, FuelTankMove } from '@/types/fuel-report';
import { ONE_MINUTE } from '@credo/kits/time';
import { monthKeysBetween } from '@/pages/fuel-report/fuelReportModel';
import { createPartitionedRecordsStore } from './createPartitionedRecordsStore';
import { createSingleRecordsStore } from './createSingleRecordsStore';

export const fuelFillsBundle = createPartitionedRecordsStore<FuelFill>({
  entity: 'fuel-fills',
  partitionLocate: 'explicit',

  cacheKey: 'ffl1.7b3d9e',

  keysForRange: monthKeysBetween,
});

export const fuelTankMovesBundle = createPartitionedRecordsStore<FuelTankMove>({
  entity: 'fuel-tank-moves',
  partitionLocate: 'explicit',

  cacheKey: 'ftm1.c2d6a8',
  keysForRange: monthKeysBetween,
});

export const useFuelTankStore = createSingleRecordsStore<FuelTank>({
  entity: 'fuel-tanks',
  uniqueField: 'code',

  cacheKey: 'ftk1.4e8a21',
  cacheTTL: 10 * ONE_MINUTE,
});
