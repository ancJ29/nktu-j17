import type { PartitionedRecordRow } from '@/stores/createPartitionedRecordsStore';
import type { SingleRecordRow } from '@/stores/createSingleRecordsStore';

export type FuelFillSource = 'tank' | 'outside';

export type FuelStatusMark = {
  from: 'notYet' | 'warning';

  to?: 'ok' | 'notYet';
  note: string;
  by: string;
  at: number;
};

export type FuelFillExtra = {
  truckId: string;

  truckPlate?: string;
  driverName?: string;
  driverId?: string;
  litres: number;

  unitPrice?: number;

  totalAmount?: number;
  source: FuelFillSource;

  tankId?: string;
  tankName?: string;

  odometerBefore?: number;
  odometer?: number;
  note?: string;
  statusMark?: FuelStatusMark;
  createdBy: string;
  updatedBy?: string;
  isDeleted?: true;
  deletedBy?: string;
  deletedAt?: number;
};

export type FuelFill = PartitionedRecordRow & {
  recordDate: string;
  createdAt?: number;
  updatedAt?: number;
  extra: FuelFillExtra;
};

export type FuelTankExtra = {
  openingLevel?: number;

  openingDate?: string;
  isDeleted?: boolean;
  createdBy?: string;
  [key: string]: unknown;
};

export type FuelTank = SingleRecordRow & {
  code: string;
  isActive?: boolean;
  createdAt?: number;
  updatedAt?: number;
  extra?: FuelTankExtra;
};

export type FuelTankMoveKind = 'delivery' | 'adjustment';

export type FuelTankMove = PartitionedRecordRow & {
  recordDate: string;
  createdAt?: number;
  updatedAt?: number;
  extra: {
    tankId: string;
    kind: FuelTankMoveKind;
    litres: number;
    note?: string;
    createdBy: string;
    updatedBy?: string;
    isDeleted?: true;
    deletedBy?: string;
    deletedAt?: number;
  };
};
