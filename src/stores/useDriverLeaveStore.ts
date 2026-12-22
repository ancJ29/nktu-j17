import type { DriverLeaveRow } from '@/types';
import { ONE_MINUTE } from '@credo/kits/time';
import { createSingleRecordsStore } from './createSingleRecordsStore';

const DRIVER_LEAVE_RECORD_TARGET = {
  entity: 'driver-leave',
} as const;

export const useDriverLeaveStore = createSingleRecordsStore<DriverLeaveRow>({
  ...DRIVER_LEAVE_RECORD_TARGET,

  cacheKey: 'dlv.7b41e9',
  cacheTTL: 10 * ONE_MINUTE,
});
