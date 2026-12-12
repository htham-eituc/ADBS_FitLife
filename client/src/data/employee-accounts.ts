import { useEffect, useSyncExternalStore } from 'react';
import { staffApi, type Staff } from '@/api/staff-pt';
import type { Role } from '@/layouts/navigation';
import { selectBranch, useActiveBranch } from './active-branch';

export type EmployeeRole = 'manager' | 'reception' | 'sales' | 'trainer';
export const isEmployeeRole = (role: Role): role is EmployeeRole =>
  role === 'manager' || role === 'reception' || role === 'sales' || role === 'trainer';

const positions: Record<EmployeeRole, string> = {
  manager: 'Quản lý chi nhánh',
  reception: 'Lễ tân',
  sales: 'Nhân viên bán hàng',
  trainer: 'HLV',
};
const key = (role: EmployeeRole) => `fitlife.active-employee.${role}`;
const selected: Partial<Record<EmployeeRole, number>> = {};
for (const role of Object.keys(positions) as EmployeeRole[]) {
  try {
    const id = Number(sessionStorage.getItem(key(role)));
    if (Number.isInteger(id) && id > 0) selected[role] = id;
  } catch { /* Keep selection in memory. */ }
}

let staff: Staff[] = [];
let loading = true;
let error = '';
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const notify = () => listeners.forEach(listener => listener());
const getStaff = () => staff;
const getLoading = () => loading;
const getError = () => error;
const selectedId = (role: EmployeeRole) => selected[role] ?? 0;

export function refreshEmployeeAccounts(): Promise<void> {
  if (pending) return pending;
  loading = true;
  error = '';
  notify();
  pending = staffApi.list().then(rows => {
    staff = rows;
    error = '';
  }).catch(cause => {
    error = cause instanceof Error ? cause.message : 'Không tải được nhân viên.';
    throw cause;
  }).finally(() => {
    loading = false;
    pending = null;
    notify();
  });
  return pending;
}

export function selectEmployee(role: EmployeeRole, id: number) {
  const employee = staff.find(row => row.staff_id === id && row.position === positions[role]);
  if (!employee) return;
  selected[role] = id;
  try { sessionStorage.setItem(key(role), String(id)); } catch { /* Keep selection in memory. */ }
  if (employee.branch_id) selectBranch(employee.branch_id);
  notify();
}

export function useEmployeeAccounts(role: EmployeeRole) {
  const rows = useSyncExternalStore(subscribe, getStaff);
  const busy = useSyncExternalStore(subscribe, getLoading);
  const loadError = useSyncExternalStore(subscribe, getError);
  const id = useSyncExternalStore(subscribe, () => selectedId(role));
  const branch = useActiveBranch();
  useEffect(() => {
    void refreshEmployeeAccounts().catch(() => {});
    const reload = () => { void refreshEmployeeAccounts().catch(() => {}); };
    window.addEventListener('fitlife:staff-changed', reload);
    window.addEventListener('focus', reload);
    return () => {
      window.removeEventListener('fitlife:staff-changed', reload);
      window.removeEventListener('focus', reload);
    };
  }, []);
  const candidates = rows.filter(row => row.position === positions[role]);
  const active = candidates.find(row => row.staff_id === id)
    ?? candidates.find(row => row.branch_id === branch)
    ?? candidates[0]
    ?? null;
  return { candidates, active, loading: busy, error: loadError, reload: refreshEmployeeAccounts };
}
