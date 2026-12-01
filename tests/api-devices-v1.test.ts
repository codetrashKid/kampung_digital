import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isDbConfigured = vi.fn();
const getMember = vi.fn();
const saveDeviceToken = vi.fn();
const removeDeviceToken = vi.fn();

vi.mock("@/lib/db", () => ({ isDbConfigured: () => isDbConfigured() }));
vi.mock("@/lib/auth", () => ({ getMember: () => getMember() }));
vi.mock("@/lib/queries", () => ({ getCurrentCommunity: vi.fn() }));
vi.mock("@/lib/push-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/push-queries")>()),
  saveDeviceToken: (...a: unknown[]) => saveDeviceToken(...a),
  removeDeviceToken: (...a: unknown[]) => removeDeviceToken(...a),
}));

import { DELETE, POST } from "@/app/api/v1/devices/route";

const ctx = { params: Promise.resolve({}) };
const req = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/v1/devices", { method, body: body === undefined ? undefined : JSON.stringify(body) });
const TOKEN = "t".repeat(40);

beforeEach(() => {
  vi.resetAllMocks();
  isDbConfigured.mockReturnValue(true);
  getMember.mockResolvedValue({ community: { id: "c1" }, user: { id: "u1" }, role: "warga" });
});

describe("POST /api/v1/devices", () => {
  it("401 tanpa login", async () => {
    getMember.mockResolvedValue(null);
    expect((await POST(req("POST", { token: TOKEN, platform: "android" }), ctx)).status).toBe(401);
    expect(saveDeviceToken).not.toHaveBeenCalled();
  });
  it("menyimpan token untuk warga yang login", async () => {
    expect((await POST(req("POST", { token: TOKEN, platform: "android" }), ctx)).status).toBe(201);
    expect(saveDeviceToken).toHaveBeenCalledWith("c1", "u1", TOKEN, "android");
  });
  it("400 untuk token/platform tidak valid", async () => {
    expect((await POST(req("POST", { token: "x", platform: "android" }), ctx)).status).toBe(400);
    expect((await POST(req("POST", { token: TOKEN, platform: "web" }), ctx)).status).toBe(400);
    expect(saveDeviceToken).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/v1/devices", () => {
  it("menghapus token milik akun sendiri", async () => {
    expect((await DELETE(req("DELETE", { token: TOKEN }), ctx)).status).toBe(200);
    expect(removeDeviceToken).toHaveBeenCalledWith("c1", "u1", TOKEN);
  });
  it("400 untuk token tidak valid", async () => {
    expect((await DELETE(req("DELETE", { token: "" }), ctx)).status).toBe(400);
  });
});
