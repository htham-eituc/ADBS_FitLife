import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const profile = (id = 1) => ({
  member_id: id, full_name: "Database member " + id,
  email: "member" + id + "@example.test", phone: "0901234567",
  tier_name: "Silver", year_points: 0, year_spending: 0,
});
const input = {
  full_name: "New member", phone: "0901234567", email: "member@example.test",
  national_id: "123456789012", gender: "Nam", dob: "2000-01-01",
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const loadStore = () => import("../../client/src/data/member-characters.ts");

beforeEach(() => {
  vi.resetModules();
  const selection = new Map();
  vi.stubGlobal("sessionStorage", {
    getItem: (key) => selection.get(key) ?? null,
    setItem: (key, value) => selection.set(key, value),
  });
  vi.stubGlobal("localStorage", {
    getItem: () => { throw new Error("Account data must come from the API"); },
    setItem: () => { throw new Error("Account data must be saved by the API"); },
  });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

describe("Database-backed member account selection", () => {
  it("has no frontend demo account before loading or when the database is empty", async () => {
    const store = await loadStore();
    expect(store.getActiveMember()).toBeNull();
    fetch.mockResolvedValueOnce(json([]));
    await store.refreshMemberCharacters();
    expect(store.getActiveMember()).toBeNull();
  });

  it("defaults to a real database member and ignores a stale demo selection", async () => {
    sessionStorage.setItem("fitlife.active-member.v2", "demo-member");
    const store = await loadStore();
    fetch.mockResolvedValueOnce(json([profile(10), profile(1)]));
    await store.refreshMemberCharacters();
    expect(store.getActiveMember()).toMatchObject({ id: "HV0010", name: profile(10).full_name });
  });

  it("falls back to another database member when the selected member is removed", async () => {
    const store = await loadStore();
    fetch.mockResolvedValueOnce(json([profile(10), profile(1)]));
    await store.refreshMemberCharacters();
    store.selectMemberCharacter("HV0001");
    fetch.mockResolvedValueOnce(json([profile(10)]));
    await store.refreshMemberCharacters();
    expect(store.getActiveMember().id).toBe("HV0010");
  });

  it("creates through POST and uses database-generated identity and tier", async () => {
    fetch.mockResolvedValueOnce(json(profile(42), 201));
    const store = await loadStore();
    const account = await store.createMemberCharacter(input);
    expect(fetch).toHaveBeenCalledWith("/api/members", expect.objectContaining({
      method: "POST", body: JSON.stringify(input),
    }));
    expect(account).toMatchObject({ id: "HV0042", tier: "Silver", points: 0, spending: 0 });
    store.selectMemberCharacter(account.id);
    expect(store.getActiveMember()).toEqual(account);
  });

  it("restores the selected database member after a page reload", async () => {
    fetch.mockResolvedValueOnce(json([profile()]));
    let store = await loadStore();
    await store.refreshMemberCharacters();
    store.selectMemberCharacter("HV0001");
    vi.resetModules();
    fetch.mockResolvedValueOnce(json([profile()]));
    store = await loadStore();
    await store.refreshMemberCharacters();
    expect(store.getActiveMember()).toMatchObject({ id: "HV0001", name: profile().full_name });
  });

  it("shows the API error and does not add an account when creation fails", async () => {
    fetch.mockResolvedValueOnce(json({ message: "Duplicate phone" }, 409));
    const store = await loadStore();
    await expect(store.createMemberCharacter(input)).rejects.toThrow("Duplicate phone");
    store.selectMemberCharacter("HV0001");
    expect(store.getActiveMember()).toBeNull();
  });

  it("keeps a newly created member when an older list request finishes later", async () => {
    let resolveList;
    fetch.mockImplementationOnce(() => new Promise((resolve) => { resolveList = resolve; }));
    fetch.mockResolvedValueOnce(json(profile(42), 201));
    const store = await loadStore();
    const loading = store.refreshMemberCharacters();
    await store.createMemberCharacter(input);
    resolveList(json([]));
    await loading;
    store.selectMemberCharacter("HV0042");
    expect(store.getActiveMember().id).toBe("HV0042");
  });

  it("reports list failures and allows retrying", async () => {
    fetch.mockRejectedValueOnce(new TypeError("Offline"));
    const store = await loadStore();
    await expect(store.refreshMemberCharacters()).rejects.toThrow();
    fetch.mockResolvedValueOnce(json([profile(42)]));
    await store.refreshMemberCharacters();
    store.selectMemberCharacter("HV0042");
    expect(store.getActiveMember().id).toBe("HV0042");
  });
});
