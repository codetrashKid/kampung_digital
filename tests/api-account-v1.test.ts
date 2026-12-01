import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isDbConfigured = vi.fn();
const getMember = vi.fn();
const getMyAccount = vi.fn();
const updateMyProfile = vi.fn();
const setPasswordHash = vi.fn();
const checkCurrentPassword = vi.fn();
const writeAudit = vi.fn();

vi.mock("@/lib/db", () => ({ isDbConfigured: () => isDbConfigured() }));
vi.mock("@/lib/auth", () => ({ getMember: () => getMember() }));
vi.mock("@/lib/queries", () => ({ getCurrentCommunity: vi.fn() }));
vi.mock("@/lib/admin-queries", () => ({ writeAudit: (...a: unknown[]) => writeAudit(...a) }));
vi.mock("@/lib/password", () => ({ hashPassword: (p: string) => `hash:${p}` }));
vi.mock("@/lib/resident-auth", () => ({ checkCurrentPassword: (...a: unknown[]) => checkCurrentPassword(...a) }));
vi.mock("@/lib/resident-queries", () => ({
  getMyAccount: (...a: unknown[]) => getMyAccount(...a),
  updateMyProfile: (...a: unknown[]) => updateMyProfile(...a),
  setPasswordHash: (...a: unknown[]) => setPasswordHash(...a),
}));

import { GET, PUT } from "@/app/api/v1/account/route";
import { POST as changePassword } from "@/app/api/v1/account/password/route";

const ctx = { params: Promise.resolve({}) };
const req = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/v1/account", {
    method,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });

const account = {
  id: "u1", full_name: "Budi", phone: "+62812", role: "warga", password_hash: "rahasia",
  address_block: "Blok A", house_number: "12", rt: "01", rw: "02", show_in_directory: true,
};

beforeEach(() => {
  vi.resetAllMocks();
  isDbConfigured.mockReturnValue(true);
  getMember.mockResolvedValue({ community: { id: "c1" }, user: { id: "u1", phone: "+62812" }, role: "warga" });
  getMyAccount.mockResolvedValue(account);
});

describe("GET /api/v1/account", () => {
  it("401 tanpa login", async () => {
    getMember.mockResolvedValue(null);
    expect((await GET(req("GET"), ctx)).status).toBe(401);
  });

  it("mengembalikan profil sendiri tanpa hash sandi", async () => {
    const text = JSON.stringify(await (await GET(req("GET"), ctx)).json());
    expect(text).toContain("Blok A");
    expect(text).not.toContain("rahasia");
    expect(text).not.toContain("password");
  });
});

describe("PUT /api/v1/account", () => {
  const valid = { address_block: " Blok B ", house_number: "7", rt: "03", rw: "04", show_in_directory: true };

  it("menyimpan profil valid untuk pemanggil di lingkungannya dan mencatat audit", async () => {
    const res = await PUT(req("PUT", valid), ctx);
    expect(res.status).toBe(200);
    expect(updateMyProfile).toHaveBeenCalledWith("c1", "u1", {
      address_block: "Blok B", house_number: "7", rt: "03", rw: "04", show_in_directory: true,
    });
    expect(writeAudit).toHaveBeenCalledWith("c1", "u1", "resident.update", "user", "u1");
  });

  it("show_in_directory hanya true yang berarti tampil", async () => {
    await PUT(req("PUT", { ...valid, show_in_directory: "on" }), ctx);
    expect(updateMyProfile.mock.calls[0][2].show_in_directory).toBe(false);
  });

  it("400 untuk data tidak sah, tanpa menyimpan", async () => {
    const res = await PUT(req("PUT", { ...valid, address_block: "", rt: "abc" }), ctx);
    expect(res.status).toBe(400);
    expect((await res.json()).errors.length).toBeGreaterThan(1);
    expect(updateMyProfile).not.toHaveBeenCalled();
  });

  it("400 untuk bukan JSON/objek dan 413 untuk isi terlalu besar", async () => {
    expect((await PUT(req("PUT", "bukan json"), ctx)).status).toBe(400);
    expect((await PUT(req("PUT", "[1]"), ctx)).status).toBe(400);
    expect((await PUT(req("PUT", { address_block: "x".repeat(5000) }), ctx)).status).toBe(413);
  });
});

describe("POST /api/v1/account/password", () => {
  const valid = { current_password: "lama-lama", new_password: "baru-baru-1", new_password_confirm: "baru-baru-1" };

  it("mengganti sandi bila sandi lama benar", async () => {
    checkCurrentPassword.mockResolvedValue(null);
    const res = await changePassword(req("POST", valid), ctx);
    expect(res.status).toBe(200);
    expect(checkCurrentPassword).toHaveBeenCalledWith("u1", "+62812", "c1", "lama-lama");
    expect(setPasswordHash).toHaveBeenCalledWith("u1", "hash:baru-baru-1");
    expect(writeAudit).toHaveBeenCalledWith("c1", "u1", "resident.password", "user", "u1");
  });

  it("meneruskan kegagalan sandi lama (403) dan batas laju (429) tanpa mengubah sandi", async () => {
    for (const status of [403, 429]) {
      checkCurrentPassword.mockResolvedValueOnce({ error: `gagal ${status}`, status });
      const res = await changePassword(req("POST", valid), ctx);
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({ error: `gagal ${status}` });
    }
    expect(setPasswordHash).not.toHaveBeenCalled();
  });

  it("400 bila sandi baru terlalu pendek atau konfirmasi beda, tanpa memeriksa sandi lama", async () => {
    expect((await changePassword(req("POST", { ...valid, new_password: "pendek", new_password_confirm: "pendek" }), ctx)).status).toBe(400);
    expect((await changePassword(req("POST", { ...valid, new_password_confirm: "lain-lain-1" }), ctx)).status).toBe(400);
    expect(checkCurrentPassword).not.toHaveBeenCalled();
  });
});
