import { describe, expect, it } from "vitest";
// @ts-expect-error skrip .mjs tanpa tipe
import { DEFAULT_RETENTION_DAYS, parseArgs } from "../scripts/chat-purge.mjs";

describe("chat-purge parseArgs", () => {
  it("default: dry-run dengan masa simpan 365 hari", () => {
    expect(parseArgs([])).toEqual({ apply: false, days: DEFAULT_RETENTION_DAYS });
  });
  it("--apply dan --days dibaca", () => {
    expect(parseArgs(["--apply", "--days=90"])).toEqual({ apply: true, days: 90 });
  });
  it("menolak days terlalu kecil, bukan angka, dan argumen asing", () => {
    expect(() => parseArgs(["--days=29"])).toThrow();
    expect(() => parseArgs(["--days=abc"])).toThrow();
    expect(() => parseArgs(["--days="])).toThrow();
    expect(() => parseArgs(["--hapus-semua"])).toThrow();
  });
});
