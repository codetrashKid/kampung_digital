import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isDbConfigured = vi.fn();
const getMember = vi.fn();
const listDirectory = vi.fn();

vi.mock("@/lib/db", () => ({ isDbConfigured: () => isDbConfigured() }));
vi.mock("@/lib/auth", () => ({ getMember: () => getMember() }));
vi.mock("@/lib/queries", () => ({ getCurrentCommunity: vi.fn() }));
vi.mock("@/lib/resident-queries", () => ({ listDirectory: (...a: unknown[]) => listDirectory(...a) }));

import { GET } from "@/app/api/v1/directory/route";

const get = (qs = "") => GET(new NextRequest(`http://localhost/api/v1/directory${qs}`), { params: Promise.resolve({}) });

beforeEach(() => {
  vi.resetAllMocks();
  isDbConfigured.mockReturnValue(true);
  getMember.mockResolvedValue({ community: { id: "c1" }, user: { id: "u1" }, role: "warga" });
  listDirectory.mockResolvedValue([]);
});

describe("GET /api/v1/directory", () => {
  it("503 tanpa database dan 401 bila belum login", async () => {
    isDbConfigured.mockReturnValue(false);
    expect((await get()).status).toBe(503);
    isDbConfigured.mockReturnValue(true);
    getMember.mockResolvedValue(null);
    const res = await get();
    expect(res.status).toBe(401);
    expect(listDirectory).not.toHaveBeenCalled();
  });

  it("memfilter lingkungan pemanggil, menetralkan wildcard, dan membatasi 100", async () => {
    await get("?q=" + encodeURIComponent("  Si%_ri  "));
    expect(listDirectory).toHaveBeenCalledWith("c1", "Si\\%\\_ri", 100);
  });

  it("hanya mengembalikan id, nama, dan blok (tanpa data lain)", async () => {
    listDirectory.mockResolvedValue([{ user_id: "u2", full_name: "Sari", address_block: "Blok A", phone: "+6281", rt: "01" }]);
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.data).toEqual([{ user_id: "u2", full_name: "Sari", address_block: "Blok A" }]);
    expect(JSON.stringify(body)).not.toMatch(/6281|"rt"/);
  });
});
