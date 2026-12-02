import { describe, expect, it } from "vitest";
import { decryptPrivateData, encryptPrivateData, maskNumber, mergePrivateData, parsePrivateData, privateDataKey } from "@/lib/private-data";

const C = "11111111-1111-4111-8111-111111111111";
const U1 = "22222222-2222-4222-8222-222222222222";
const U2 = "33333333-3333-4333-8333-333333333333";
const key = privateDataKey("ab".repeat(32))!;
const data = { nik: "0000000000000001", kk: "0000000000000002" };

const form = (v: Record<string, string>) => ({ get: (n: string) => v[n] ?? null });

describe("privateDataKey", () => {
  it("hanya menerima 64 karakter heksadesimal", () => {
    expect(key).toHaveLength(32);
    expect(privateDataKey("")).toBeNull();
    expect(privateDataKey("ab".repeat(31))).toBeNull();
    expect(privateDataKey("zz".repeat(32))).toBeNull();
  });
});

describe("enkripsi data privat", () => {
  const enc = encryptPrivateData(data, C, U1, key);

  it("bisa dibuka pemiliknya dan tidak memuat nilai asli", () => {
    expect(enc).not.toContain(data.nik);
    expect(decryptPrivateData(enc, C, U1, key)).toEqual(data);
  });

  it("memakai IV acak", () => {
    expect(encryptPrivateData(data, C, U1, key)).not.toBe(enc);
  });

  it("gagal untuk akun lain, kunci lain, atau data yang diubah", () => {
    expect(decryptPrivateData(enc, C, U2, key)).toBeNull();
    expect(decryptPrivateData(enc, C, U1, privateDataKey("cd".repeat(32))!)).toBeNull();
    const parts = enc.split(".");
    parts[3] = (parts[3][0] === "A" ? "B" : "A") + parts[3].slice(1);
    expect(decryptPrivateData(parts.join("."), C, U1, key)).toBeNull();
    expect(decryptPrivateData("rusak", C, U1, key)).toBeNull();
  });
});

describe("maskNumber", () => {
  it("hanya menyisakan 4 angka awal dan akhir", () => {
    expect(maskNumber("1234567890123456")).toBe("1234••••••••3456");
    expect(maskNumber(null)).toBeNull();
  });
});

describe("parsePrivateData", () => {
  it("menerima salah satu isian dan mengabaikan spasi", () => {
    expect(parsePrivateData(form({ nik: "0000 0000 0000 0001", consent: "on" }))).toEqual({ ok: true, value: { nik: data.nik, kk: null } });
  });

  it("menolak panjang salah, isian kosong, dan tanpa persetujuan", () => {
    expect(parsePrivateData(form({ nik: "123", consent: "on" })).ok).toBe(false);
    expect(parsePrivateData(form({ consent: "on" })).ok).toBe(false);
    expect(parsePrivateData(form({ nik: data.nik })).ok).toBe(false);
  });

  it("isian kosong mempertahankan nilai lama", () => {
    expect(mergePrivateData(data, { nik: null, kk: "0000000000000003" })).toEqual({ nik: data.nik, kk: "0000000000000003" });
  });
});
