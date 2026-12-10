import { useSyncExternalStore } from "react";
import { member } from "./member";
import { TIERS } from "./tiers";

export type MemberTier = (typeof TIERS)[number]["name"];
export type MemberCharacter = typeof member;
const STORAGE_KEY = "fitlife.member-characters.v1";
const ACTIVE_KEY = "fitlife.active-member.v1";
export const DEFAULT_MEMBER_ID = member.id;
const initialCharacters: MemberCharacter[] = [{ ...member }];
const isCharacter = (value: unknown): value is MemberCharacter => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return ["id", "name", "email", "phone", "branch", "tier"].every((key) => typeof item[key] === "string")
    && ["points", "spending", "year"].every((key) => typeof item[key] === "number" && Number.isFinite(item[key]));
};
function readCharacters(): MemberCharacter[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved) && saved.length && saved.every(isCharacter)
      && new Set(saved.map((item) => item.id)).size === saved.length) {
      return [...initialCharacters, ...saved.filter((item) => item.id !== DEFAULT_MEMBER_ID)];
    }
  } catch { /* Use the demo character when storage is unavailable or invalid. */ }
  return initialCharacters;
}
let characters = readCharacters();
let activeId: string | null = null;
try { activeId = sessionStorage.getItem(ACTIVE_KEY); } catch { /* Selection still works in memory. */ }
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const notify = () => listeners.forEach((listener) => listener());
export const getActiveMember = () => characters.find((item) => item.id === activeId) ?? characters[0];
export function useActiveMember() {
  return useSyncExternalStore(subscribe, getActiveMember);
}
export function useMemberCharacters() {
  return useSyncExternalStore(subscribe, () => characters);
}
export function selectMemberCharacter(id: string) {
  if (!characters.some((item) => item.id === id)) return;
  activeId = id;
  try { sessionStorage.setItem(ACTIVE_KEY, id); } catch { /* Keep the in-memory selection. */ }
  notify();
}
export function createMemberCharacter(name: string, details?: { email: string; phone: string; branch: string; tier: MemberTier }) {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 80) throw new Error("Tên nhân vật cần từ 1 đến 80 ký tự.");
  if (characters.some((item) => item.name.toLocaleLowerCase("vi") === trimmedName.toLocaleLowerCase("vi"))) {
    throw new Error("Tên nhân vật đã tồn tại. Bạn chọn tên khác nhé.");
  }
  if (details && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())
    || !/^(?:\+84|0)[0-9]{9,10}$/.test(details.phone.replace(/[\s.-]/g, ""))
    || !details.branch.trim())) {
    throw new Error("Vui lòng nhập email, số điện thoại và chi nhánh hợp lệ.");
  }
  const tier = details?.tier ?? TIERS[0].name;
  if (!TIERS.some((item) => item.name === tier)) {
    throw new Error("Hạng hội viên không hợp lệ.");
  }
  const character: MemberCharacter = { ...member, ...(details ? {
    email: details.email.trim(), phone: details.phone.trim(), branch: details.branch.trim(),
  } : {}), tier, id: "HV-" + crypto.randomUUID(), name: trimmedName };
  const next = [...characters, character];
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
  catch { throw new Error("Không lưu được nhân vật. Hãy cho phép trình duyệt lưu dữ liệu rồi thử lại."); }
  characters = next;
  notify();
  return character;
}
