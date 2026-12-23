import type { DriverSheetRow } from '@/types';
import { createPartitionedRecordsStore } from './createPartitionedRecordsStore';

export const driverStatusRowsBundle = createPartitionedRecordsStore<DriverSheetRow>({
  entity: 'driver-status-rows',
  partitionLocate: 'explicit',

  cacheKey: 'dsr1.5c9e72',
});
