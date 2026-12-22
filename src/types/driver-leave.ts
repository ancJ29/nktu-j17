import type { SingleRecordRow } from '@/stores/createSingleRecordsStore';

export type DriverLeaveRow = SingleRecordRow & {
  driverId: string;
  driverName: string;
  fromDate: string;
  toDate: string;
  note: string;
  createdAt?: number;
  updatedAt?: number;
};
