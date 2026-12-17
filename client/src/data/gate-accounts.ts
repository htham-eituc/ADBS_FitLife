import { useSyncExternalStore } from "react";
import type { Gate } from "@/api/checkins";
import { selectBranch } from "./active-branch";

// Tài khoản của vai Cửa kiểm soát là một cửa ở chi nhánh đang chọn (active-branch).
const ACTIVE_KEY = "fitlife.active-gate";
let activeGateNo = 0;
try {
  const saved = Number(sessionStorage.getItem(ACTIVE_KEY));
  if (Number.isInteger(saved) && saved > 0) activeGateNo = saved;
} catch { /* Selection still works in memory. */ }

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useActiveGateNo = () => useSyncExternalStore(subscribe, () => activeGateNo);

export function selectGateNo(gateNo: number) {
  if (!Number.isInteger(gateNo) || gateNo < 1) return;
  activeGateNo = gateNo;
  try { sessionStorage.setItem(ACTIVE_KEY, String(gateNo)); } catch { /* Keep the in-memory selection. */ }
  listeners.forEach((listener) => listener());
}

export function selectGate(gate: Gate) {
  selectBranch(gate.branch_id);
  selectGateNo(gate.gate_no);
}

// Cửa đã chọn nếu còn hoạt động ở chi nhánh đó, không thì cửa hoạt động đầu tiên.
export function findActiveGate(gates: Gate[], branchId: number, gateNo: number): Gate | null {
  const usable = gates.filter((gate) => gate.branch_id === branchId && gate.status === "Hoạt động");
  return usable.find((gate) => gate.gate_no === gateNo) ?? usable[0] ?? null;
}
