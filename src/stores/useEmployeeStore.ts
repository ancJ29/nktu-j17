import type { Employee, EmployeeExtra } from '@/types';
import { cMngtConnector } from '@credo/connectors/connector';
import { createEntityStore } from './createEntityStore';
import { ONE_MINUTE } from '@credo/kits/time';

type EmployeePatch = Omit<Parameters<typeof cMngtConnector.updateEmployee<EmployeeExtra>>[0], 'id'>;

export type EmployeeUpdateMeta = {
  ssoWarning?: string;

  loginPassword?: string;
};

const adapters = {
  fetchAll: (hash?: string) =>
    cMngtConnector
      .getAllEmployees<EmployeeExtra>({ hash })
      .then((r) => (r.changed ? { items: r.employees, hash: r.hash } : null)),
  fetchOne: (id: string) =>
    cMngtConnector.getEmployeeById<EmployeeExtra>({ id }).then((r) => r.employee),
  update: (id: string, patch: EmployeePatch) =>
    cMngtConnector.updateEmployee<EmployeeExtra>({ id, ...patch }).then((r) => ({
      item: r.employee,
      listHash: r.listHash,
      meta: { ssoWarning: r.ssoWarning, loginPassword: r.loginPassword },
    })),
};

export const useEmployeeStore = createEntityStore<
  Employee,
  EmployeePatch,
  Partial<Employee>,
  EmployeeUpdateMeta
>({
  cacheKey: 'emp',
  cacheTTL: 10 * ONE_MINUTE,
  ...adapters,
});

export type EmployeeWriteResult = { employee: Employee; ssoWarning?: string };

export const createEmployee = async (
  input: Partial<Employee> & { extra: EmployeeExtra },
): Promise<EmployeeWriteResult> => {
  const expectedListHash = useEmployeeStore.getState().hash ?? undefined;

  const res = await cMngtConnector.createEmployee<EmployeeExtra>({
    ...(input as Parameters<typeof cMngtConnector.createEmployee<EmployeeExtra>>[0]),
    ...(expectedListHash && { expectedListHash }),
  });
  return { employee: res.employee, ...(res.ssoWarning && { ssoWarning: res.ssoWarning }) };
};

export const archiveEmployee = async (
  employee: Employee,
): Promise<{ item: Employee; meta?: EmployeeUpdateMeta }> => {
  return useEmployeeStore.getState().updateSafelyWithMeta({
    id: employee.id,
    version: employee.version,
    patch: {
      isActive: false,
      extra: { ...employee.extra, isDeleted: true },
    } as Omit<EmployeePatch, 'version'>,
  });
};

export const updateEmployeeLoginPassword = async (args: {
  id: string;
  password: string;
}): Promise<{ ssoWarning?: string }> => {
  const res = await cMngtConnector.updateEmployeeLoginPassword(args);
  return { ...(res.ssoWarning && { ssoWarning: res.ssoWarning }) };
};

export const fetchEmployeeById = async (id: string): Promise<Employee> =>
  (await cMngtConnector.getEmployeeById<EmployeeExtra>({ id })).employee;

export const generateEmployeeLoginToken = async (args: {
  id: string;
  expiration?: number;
}): Promise<{ token?: string }> => cMngtConnector.generateEmployeeLoginToken(args);

export const importBatchEmployees = (items: ReadonlyArray<Record<string, unknown>>) =>
  cMngtConnector.importBatchEmployees<EmployeeExtra>({
    items: items as Parameters<
      typeof cMngtConnector.importBatchEmployees<EmployeeExtra>
    >[0]['items'],
  });
