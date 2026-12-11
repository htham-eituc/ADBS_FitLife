import { useEffect, useSyncExternalStore } from "react";
import { memberApi, memberCode, type Member, type MemberInput } from "../api/members";

export type MemberCharacter = {
  id: string;
  name: string;
  email: string;
  phone: string;
  branch: string;
  tier: string;
  points: number;
  spending: number;
  year: number;
};
const ACTIVE_KEY = "fitlife.active-member.v2";
let characters: MemberCharacter[] = [];
let loadState = { loading: true, error: "" };
let activeId: string | null = null;
try { activeId = sessionStorage.getItem(ACTIVE_KEY); } catch { /* Selection still works in memory. */ }
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const notify = () => listeners.forEach((listener) => listener());
let pending: Promise<void> | null = null;
let revision = 0;

function toCharacter(profile: Member): MemberCharacter {
  return {
    id: memberCode(profile.member_id),
    name: profile.full_name,
    email: profile.email,
    phone: profile.phone,
    branch: "Chưa có chi nhánh đăng ký",
    tier: profile.tier_name,
    points: profile.year_points,
    spending: profile.year_spending,
    year: new Date().getFullYear(),
  };
}

export function refreshMemberCharacters(): Promise<void> {
  if (pending) return pending;
  const requestRevision = revision;
  loadState = { loading: true, error: "" };
  notify();
  pending = memberApi.list().then((profiles) => {
    // A create response received during this request is newer than the list.
    if (requestRevision !== revision) return;
    characters = profiles.map(toCharacter);
    notify();
  }).catch((cause) => {
    loadState = { loading: false, error: cause instanceof Error ? cause.message : "Không tải được danh sách hội viên." };
    throw cause;
  }).finally(() => {
    pending = null;
    loadState = { ...loadState, loading: false };
    notify();
  });
  return pending;
}

function useMemberRefresh() {
  useEffect(() => {
    const refresh = () => { void refreshMemberCharacters().catch(() => { /* The picker shows loading errors. */ }); };
    refresh();
    window.addEventListener("fitlife:members-changed", refresh);
    return () => window.removeEventListener("fitlife:members-changed", refresh);
  }, []);
}

export const getActiveMember = () => characters.find((item) => item.id === activeId) ?? characters[0] ?? null;
export function useActiveMember() {
  useMemberRefresh();
  return useSyncExternalStore(subscribe, getActiveMember);
}
export function useMemberLoadState() {
  return useSyncExternalStore(subscribe, () => loadState);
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
export async function createMemberCharacter(input: MemberInput) {
  const profile = await memberApi.create(input);
  const character = toCharacter(profile);
  revision += 1;
  characters = [character, ...characters.filter((item) => item.id !== character.id)];
  notify();
  return character;
}
