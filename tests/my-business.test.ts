import { describe, expect, it } from "vitest";
import { needsReview, ownerStatusText, parseMyBusiness, parseRejectionReason } from "@/lib/my-business";

const form = (v: Record<string, string>) => ({ get: (n: string) => v[n] ?? null });
const CAT = "11111111-1111-1111-1111-111111111111";
const valid = { name: "Warung Contoh", category_id: CAT, description: "Menjual nasi dan lauk." };
const value = { name: "Warung Contoh", category_id: CAT, description: "Menjual nasi dan lauk.", address: null, phone_wa: null };

describe("parseMyBusiness", () => {
  it("menerima tanpa nomor WhatsApp dan tidak menerima status dari klien", () => {
    expect(parseMyBusiness(form({ ...valid, status: "active" }))).toEqual({ ok: true, value });
  });
  it("mewajibkan persetujuan bila nomor diisi", () => {
    expect(parseMyBusiness(form({ ...valid, phone_wa: "0800-0000-0001" })).ok).toBe(false);
    const r = parseMyBusiness(form({ ...valid, phone_wa: "0800-0000-0001", phone_consent: "on" }));
    expect(r.ok && r.value.phone_wa).toBe("+6280000000001");
  });
  it("menolak isian kurang", () => {
    expect(parseMyBusiness(form({ ...valid, name: "ab" })).ok).toBe(false);
    expect(parseMyBusiness(form({ ...valid, description: "pendek" })).ok).toBe(false);
    expect(parseMyBusiness(form({ ...valid, category_id: "x" })).ok).toBe(false);
  });
});

describe("needsReview", () => {
  it("tanpa perubahan, usaha tayang tetap tayang", () => {
    expect(needsReview({ ...value, status: "active" }, value)).toBe(false);
  });
  it("perubahan isi diperiksa ulang", () => {
    expect(needsReview({ ...value, status: "active" }, { ...value, phone_wa: "+6280000000001" })).toBe(true);
  });
  it("yang ditolak atau disembunyikan pengurus selalu diajukan ulang", () => {
    for (const status of ["rejected", "draft", "archived"]) expect(needsReview({ ...value, status }, value)).toBe(true);
  });
});

describe("alasan dan status", () => {
  it("alasan penolakan wajib", () => {
    expect(parseRejectionReason(form({ reason: " " })).ok).toBe(false);
    expect(parseRejectionReason(form({ reason: "Foto tidak sesuai" })).ok).toBe(true);
  });
  it("menjelaskan status ke pemilik", () => {
    expect(ownerStatusText("pending", false)).toContain("Menunggu");
    expect(ownerStatusText("active", true)).toContain("sembunyikan");
  });
});
