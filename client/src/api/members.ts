import { request } from "./http";

export const MEMBER_GENDERS = ["Nam", "Nữ", "Khác"] as const;
export type MemberGender = (typeof MEMBER_GENDERS)[number];

// Mã hội viên, mã thẻ và ngày đăng ký do database sinh nên không có trong input.
export type MemberInput = {
  full_name: string;
  phone: string;
  email: string;
  national_id: string;
  gender: MemberGender;
  dob: string;
};

export type MemberStatus = "Còn hiệu lực" | "Sắp hết hạn" | "Hết hạn" | "Chưa có gói" | "Chưa bắt đầu";

export type Member = MemberInput & {
  member_id: number;
  reg_date: string;
  card_code: string;
  tier_name: string;
  discount_pct: number;
  year_spending: number;
  year_points: number;
  plan_count: number;
  active_plan_count: number;
  active_plan_names: string | null;
  next_end_date: string | null;
  last_check_in: string | null;
  status: MemberStatus;
};

export type MemberPlan = {
  member_plan_id: number;
  plan_code: string;
  plan_name: string;
  service_name: string;
  plan_type: string;
  start_date: string;
  end_date: string | null;
  duration_months: number | null;
  remaining_sessions: number | null;
  booked_sessions: number;
  status: "Còn hiệu lực" | "Đã dùng hết" | "Hết hạn" | "Chưa bắt đầu";
};

export const memberCode = (id: number) => "HV" + String(id).padStart(4, "0");

// "HV0012" -> 12; mã không theo dạng này (hồ sơ chỉ có trên trình duyệt) -> null.
export const memberIdFromCode = (code: string | undefined) => {
  const match = /^HV(\d+)$/.exec(code ?? "");
  return match ? Number(match[1]) : null;
};

export const emptyMemberForm: MemberInput = {
  full_name: "",
  phone: "",
  email: "",
  national_id: "",
  gender: "Nam",
  dob: "",
};

export const toMemberForm = (member: Member): MemberInput => ({
  full_name: member.full_name,
  phone: member.phone,
  email: member.email,
  national_id: member.national_id,
  gender: member.gender,
  dob: member.dob,
});

async function changed<T>(operation: Promise<T>): Promise<T> {
  const result = await operation;
  window.dispatchEvent(new Event("fitlife:members-changed"));
  return result;
}

export const memberApi = {
  list: (signal?: AbortSignal) => request<Member[]>("/members", { signal }),
  get: (id: number) => request<Member>("/members/" + id),
  plans: (id: number, signal?: AbortSignal) => request<MemberPlan[]>("/members/" + id + "/plans", { signal }),
  create: (member: MemberInput) => changed(request<Member>("/members", { method: "POST", body: JSON.stringify(member) })),
  update: (id: number, member: MemberInput) => changed(request<Member>("/members/" + id, { method: "PUT", body: JSON.stringify(member) })),
  remove: (id: number) => changed(request<void>("/members/" + id, { method: "DELETE" })),
};
