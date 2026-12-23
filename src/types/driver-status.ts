import type { PartitionedRecordRow } from '@/stores/createPartitionedRecordsStore';

export type DriverSheetShipment = '' | 'in' | 'out';

export type DriverSheetExtra = {
  order: number;

  truck: string;
  driver: string;
  customer: string;

  shipmentType: DriverSheetShipment;
  pickup: string;
  delivery: string;
  note: string;

  leave: boolean;

  createdBy: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  isDeleted?: true;
  deletedBy?: string;
  deletedAt?: number;
};

export type DriverSheetRow = PartitionedRecordRow & {
  recordDate: string;
  createdAt?: number;
  updatedAt?: number;
  extra: DriverSheetExtra;
};
