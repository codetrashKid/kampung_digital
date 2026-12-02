import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isDbConfigured = vi.fn();
const getCurrentCommunity = vi.fn();
const countFailures = vi.fn();
const recordFailure = vi.fn();
const uploadObject = vi.fn();
const isStorageConfigured = vi.fn();

vi.mock("@/lib/db", () => ({ isDbConfigured: () => isDbConfigured() }));
vi.mock("@/lib/queries", () => ({ getCurrentCommunity: () => getCurrentCommunity() }));
vi.mock("@/lib/request", () => ({ clientIp: async () => "203.0.113.9" }));
vi.mock("@/lib/resident-queries", () => ({
  countFailures: (...a: unknown[]) => countFailures(...a),
  recordFailure: (...a: unknown[]) => recordFailure(...a),
}));
vi.mock("@/lib/storage", async (orig) => ({
  ...(await orig<typeof import("@/lib/storage")>()),
  isStorageConfigured: () => isStorageConfigured(),
  uploadObject: (...a: unknown[]) => uploadObject(...a),
}));

import { POST } from "@/app/api/v1/report-photos/route";

const COMMUNITY_ID = "11111111-1111-4111-8111-111111111111";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const send = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  POST(new NextRequest("http://localhost/api/v1/report-photos", { method: "POST", body, headers }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_SECRET", "rahasia-uji-yang-cukup-panjang-1234567890");
  isDbConfigured.mockReturnValue(true);
  isStorageConfigured.mockReturnValue(true);
  getCurrentCommunity.mockResolvedValue({ id: COMMUNITY_ID, slug: "x", name: "X", description: "" });
  countFailures.mockResolvedValue(0);
  uploadObject.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/v1/report-photos", () => {
  it("201: menyimpan foto dan mengembalikan path + token", async () => {
    const res = await send(JPEG);
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data.path).toMatch(new RegExp(`^reports/${COMMUNITY_ID}/[0-9a-f-]{36}\\.jpg$`));
    expect(typeof data.token).toBe("string");
    expect(uploadObject).toHaveBeenCalledTimes(1);
    expect(uploadObject.mock.calls[0][2]).toBe("image/jpeg");
    expect(recordFailure).toHaveBeenCalledWith("photo_upload", "203.0.113.9");
  });
  it("503 bila Storage belum dikonfigurasi", async () => {
    isStorageConfigured.mockReturnValue(false);
    expect((await send(JPEG)).status).toBe(503);
    expect(uploadObject).not.toHaveBeenCalled();
  });
  it("415 untuk file yang isinya bukan gambar (header Content-Type dipalsukan)", async () => {
    const res = await send("<script>alert(1)</script>", { "content-type": "image/jpeg" });
    expect(res.status).toBe(415);
    expect(uploadObject).not.toHaveBeenCalled();
  });
  it("400 untuk isi kosong", async () => {
    expect((await send(null)).status).toBe(400);
  });
  it("413 untuk foto di atas 4 MB (lewat header maupun isi)", async () => {
    expect((await send(JPEG, { "content-length": String(5 * 1024 * 1024) })).status).toBe(413);
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(JPEG);
    expect((await send(big)).status).toBe(413);
    expect(uploadObject).not.toHaveBeenCalled();
  });
  it("429 saat unggahan jaringan melewati batas per jam", async () => {
    countFailures.mockResolvedValue(15);
    expect((await send(JPEG)).status).toBe(429);
    expect(uploadObject).not.toHaveBeenCalled();
  });
  it("502 (tanpa detail) bila Storage menolak", async () => {
    const { StorageError } = await import("@/lib/storage");
    uploadObject.mockRejectedValue(new StorageError("rahasia internal"));
    const res = await send(JPEG);
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("rahasia");
  });
});
