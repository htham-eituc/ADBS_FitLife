import { request } from "./http";

export const GATE_STATUSES = ["Hoạt động", "Tạm ngưng"] as const;
export type GateStatus = (typeof GATE_STATUSES)[number];

export type Gate = {
  branch_id: number;
  branch_name: string;
  gate_no: number;
  status: GateStatus;
  description: string | null;
  entries_today: number;
  has_visits: boolean;
};

// Giờ trả về dạng "YYYY-MM-DDTHH:MM:SS" theo giờ của database, không qua UTC.
export type Checkin = {
  checkin_id: number;
  member_id: number;
  full_name: string;
  card_code: string;
  branch_id: number;
  branch_name: string;
  entry_gate_no: number;
  exit_gate_no: number | null;
  visit_date: string;
  check_in_time: string;
  check_out_time: string | null;
  minutes: number;
  status: "Đang trong chi nhánh" | "Đã check-out";
};

export type BranchOccupancy = {
  branch_id: number;
  branch_name: string;
  branch_status: string;
  open_time: string;
  close_time: string;
  capacity: number;
  inside_now: number;
  entries_today: number;
  exits_today: number;
  active_gates: number;
};

// Cửa gửi mã thẻ; lễ tân ghi thủ công thì gửi mã hội viên.
export type Scan = { branch_id: number; gate_no: number } & (
  | { card_code: string; member_id?: never }
  | { member_id: number; card_code?: never }
);

export const CHECKINS_CHANGED = "fitlife:checkins-changed";

export const gateName = (gateNo: number | null) => (gateNo === null ? "—" : "Cửa " + gateNo);
export const clockTime = (value: string | null) => (value ? value.slice(11, 16) : "—");
export const formatMinutes = (minutes: number) =>
  minutes < 60 ? minutes + " phút" : Math.floor(minutes / 60) + " giờ " + (minutes % 60) + " phút";

async function changed<T>(operation: Promise<T>): Promise<T> {
  const result = await operation;
  window.dispatchEvent(new Event(CHECKINS_CHANGED));
  return result;
}

const json = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

export const gateApi = {
  create: (branchId: number, description: string) =>
    changed(request<Gate>("/gates", json("POST", { branch_id: branchId, description: description.trim() || null }))),
  update: (gate: Gate, changes: { status: GateStatus; description: string | null }) =>
    changed(request<Gate>(`/gates/${gate.branch_id}/${gate.gate_no}`, json("PUT", changes))),
  remove: (gate: Gate) =>
    changed(request<void>(`/gates/${gate.branch_id}/${gate.gate_no}`, { method: "DELETE" })),
};

export const checkinApi = {
  checkIn: (scan: Scan) => changed(request<Checkin>("/checkins", json("POST", scan))),
  checkOut: (scan: Scan) => changed(request<Checkin>("/checkins/check-out", json("POST", scan))),
};
