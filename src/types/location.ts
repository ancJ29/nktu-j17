export const DEFAULT_LOCATION_CODE = 'DEFAULT';

export const DEFAULT_LOCATION_NAME = 'Default location';

const LEGACY_EMPTY_LOCATION_CODE = '__EMPTY__';

export function isDefaultLocation(code: string | undefined | null): boolean {
  return !code || code === DEFAULT_LOCATION_CODE || code === LEGACY_EMPTY_LOCATION_CODE;
}
