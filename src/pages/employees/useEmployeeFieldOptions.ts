import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  createOptionLabelResolver,
  getDepartmentOptions,
  resolveOptions,
} from '@/utils/permission';

export function useEmployeeFieldOptions() {
  const { i18n } = useTranslation();

  const lang = i18n.language;
  return useMemo(() => {
    void lang;
    const departmentOptions = resolveOptions(getDepartmentOptions());
    return {
      departmentOptions,
      resolveDepartment: createOptionLabelResolver(departmentOptions),
    };
  }, [lang]);
}
