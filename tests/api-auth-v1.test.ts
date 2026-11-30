import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_TTL_MS, bearerToken, createSessionToken, verifySessionToken } from "@/lib/session";

const SECRET = "x".repeat(40);
const isDbConfigured = vi.fn();
const authenticateResident = vi.fn();
const getCurrentCommunity = vi.fn();
const getMyAccount = vi.fn();

vi.mock("@/lib/db", () => ({ isDbConfigured: () => isDbConfigured() }));
vi.mock("@/lib/auth", () => ({ getAuthSecret: () => SECRET, isAuthConfigured: () => true }));
vi.mock("@/lib/queries", () => ({ getCurrentCommunity: () => getCurrentCommunity() }));
vi.mock("@/lib/request", () => ({ clientIp: async () => "203.0.113.5" }));
vi.mock("@/lib/resident-auth", () => ({ authenticateResident: (...a: unknown[]) => authenticateResident(...a) }));
vi.mock("@/lib/resident-queries", () => ({ getMyAccount: (...a: unknown[]) => getMyAccount(...a) }));

import { POST as login } from "@/app/api/v1/auth/login/route";

const post = (body: unknown) =>
  login(new NextRequest("http://localhost/api/v1/auth/login", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  vi.resetAllMocks();
  isDbConfigured.mockReturnValue(true);
  getCurrentCommunity.mockResolvedValue({ id: "c1", name: "Contoh" });
});

describe("bearerToken", () => {
  it("membaca token dari header Bearer yang sah", () => {
    const t = createSessionToken("u1", SECRET);
    expect(bearerToken(`Bearer ${t}`)).toBe(t);
    expect(verifySessionToken(bearerToken(`Bearer ${t}`), SECRET)).toBe("u1");
  });
  it("menolak header kosong, skema lain, atau bentuk salah", () => {
    expect(bearerToken(null)).toBeUndefined();
    expect(bearerToken("")).toBeUndefined();
    expect(bearerToken("Basic abc.def")).toBeUndefined();
    expect(bearerToken("Bearer abc")).toBeUndefined();
    expect(bearerToken("Bearer a b.c")).toBeUndefined();
    expect(bearerToken("bearer abc.def")).toBeUndefined();
  });
});

describe("POST /api/v1/auth/login", () => {
  it("503 tanpa database", async () => {
    isDbConfigured.mockReturnValue(false);
    expect((await post({ phone: "0812", password: "x" })).status).toBe(503);
  });

  it("400 untuk JSON tidak sah atau bukan objek", async () => {
    expect((await post("bukan json")).status).toBe(400);
    expect((await post("[1,2]")).status).toBe(400);
    expect((await post("null")).status).toBe(400);
  });

  it("413 untuk isi terlalu besar", async () => {
    expect((await post({ phone: "1", password: "x".repeat(3000) })).status).toBe(413);
  });

  it("meneruskan kegagalan (401/403/429) dengan pesan dari server", async () => {
    for (const status of [401, 403, 429]) {
      authenticateResident.mockResolvedValueOnce({ ok: false, error: `gagal ${status}`, status });
      const res = await post({ phone: "0812", password: "x" });
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({ error: `gagal ${status}` });
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("sukses: token sah untuk pengguna itu, kedaluwarsa 7 hari, tanpa data sensitif", async () => {
    authenticateResident.mockResolvedValue({ ok: true, userId: "u1" });
    getMyAccount.mockResolvedValue({ id: "u1", full_name: "Budi", role: "warga", phone: "+6281", password_hash: "rahasia" });
    const before = Date.now();
    const res = await post({ phone: "0812", password: "benar" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(authenticateResident).toHaveBeenCalledWith("0812", "benar", "203.0.113.5", "app");
    expect(verifySessionToken(body.token, SECRET)).toBe("u1");
    expect(body.user).toEqual({ id: "u1", full_name: "Budi", role: "warga" });
    const ttl = new Date(body.expires_at).getTime() - before;
    expect(ttl).toBeGreaterThan(SESSION_TTL_MS - 5000);
    expect(ttl).toBeLessThan(SESSION_TTL_MS + 5000);
    expect(JSON.stringify(body)).not.toMatch(/rahasia|\+6281/);
  });

  it("500 tanpa membocorkan detail saat terjadi error", async () => {
    authenticateResident.mockRejectedValue(new Error("koneksi db: sandi=abc"));
    const res = await post({ phone: "0812", password: "x" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("abc");
  });
});
