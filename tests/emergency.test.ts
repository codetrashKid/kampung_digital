import { describe, expect, it } from "vitest";
import { groupContacts, normalizeDialNumber, parseContact, whatsappUrl } from "@/lib/emergency";

const form = (v: Record<string, string>) => ({ get: (n: string) => v[n] ?? null });
const valid = { name: "Pos satpam", category: "keamanan", phone: "0800 000-0001", sort_order: "10", consent: "on" };

describe("normalizeDialNumber", () => {
  it("menerima nomor pendek, telepon rumah, dan ponsel", () => {
    expect(normalizeDialNumber("112")).toBe("112");
    expect(normalizeDialNumber("(021) 000-0000")).toBe("0210000000");
    expect(normalizeDialNumber("+62 800 0000 0001")).toBe("+6280000000001");
  });
  it("menolak huruf, terlalu pendek, dan tautan", () => {
    for (const raw of ["", "12", "abc", "tel:112", "112;ext=1", "1".repeat(16)]) expect(normalizeDialNumber(raw)).toBeNull();
  });
});

describe("whatsappUrl", () => {
  it("hanya untuk nomor ponsel atau berkode negara", () => {
    expect(whatsappUrl("080000000001")).toBe("https://wa.me/6280000000001");
    expect(whatsappUrl("+6280000000001")).toBe("https://wa.me/6280000000001");
    expect(whatsappUrl("112")).toBeNull();
    expect(whatsappUrl("0210000000")).toBeNull();
  });
});

describe("parseContact", () => {
  it("menerima isian lengkap dan merapikan nomor", () => {
    expect(parseContact(form(valid))).toEqual({
      ok: true,
      value: { name: "Pos satpam", category: "keamanan", phone: "08000000001", has_whatsapp: false, note: null, sort_order: 10, is_active: false },
    });
  });
  it("menolak tanpa persetujuan, kategori asing, dan WhatsApp untuk nomor pendek", () => {
    expect(parseContact(form({ ...valid, consent: "" })).ok).toBe(false);
    expect(parseContact(form({ ...valid, category: "lain" })).ok).toBe(false);
    expect(parseContact(form({ ...valid, phone: "112", has_whatsapp: "on" })).ok).toBe(false);
    expect(parseContact(form({ ...valid, sort_order: "1000" })).ok).toBe(false);
  });
});

describe("groupContacts", () => {
  it("mengurutkan kategori dan melewati yang kosong", () => {
    const g = groupContacts([{ category: "pengurus" }, { category: "darurat" }]);
    expect(g.map((x) => x.value)).toEqual(["darurat", "pengurus"]);
  });
});
