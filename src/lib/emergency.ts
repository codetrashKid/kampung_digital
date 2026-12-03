// Logika murni nomor darurat dan penting: kategori, validasi form pengurus, dan tautan telepon. Tanpa database.
import { collect, lengthError, text, type Getter, type Result } from "./validation";

/** Urutan di sini adalah urutan tampil. */
export const CONTACT_CATEGORIES = [
  { value: "darurat", label: "Darurat" },
  { value: "keamanan", label: "Keamanan" },
  { value: "kesehatan", label: "Kesehatan" },
  { value: "pengurus", label: "Pengurus lingkungan" },
  { value: "layanan", label: "Layanan umum" },
  { value: "lainnya", label: "Lainnya" },
] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number]["value"];

export type ContactInput = {
  name: string;
  category: ContactCategory;
  phone: string;
  has_whatsapp: boolean;
  note: string | null;
  sort_order: number;
  is_active: boolean;
};

export type EmergencyContact = Pick<ContactInput, "name" | "category" | "phone" | "has_whatsapp" | "note"> & { id: string };

export function categoryLabel(value: string): string {
  return CONTACT_CATEGORIES.find((c) => c.value === value)?.label ?? "Lainnya";
}

/** Nomor yang bisa ditelepon: nomor pendek, telepon rumah, atau ponsel. Null bila tidak valid. */
export function normalizeDialNumber(raw: string): string | null {
  const cleaned = raw.replace(/[\s().-]/g, "");
  return /^\+?\d{3,15}$/.test(cleaned) ? cleaned : null;
}

/** Tautan WhatsApp hanya untuk nomor ponsel Indonesia atau nomor berkode negara; null bila tidak bisa. */
export function whatsappUrl(phone: string): string | null {
  const digits = phone.startsWith("08") ? "62" + phone.slice(1) : phone.startsWith("+") ? phone.slice(1) : phone.startsWith("628") ? phone : "";
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
}

/** Mengelompokkan menurut urutan kategori; kategori kosong dilewati. */
export function groupContacts<T extends { category: string }>(items: T[]): { value: ContactCategory; label: string; items: T[] }[] {
  return CONTACT_CATEGORIES.map((c) => ({ ...c, items: items.filter((i) => i.category === c.value) })).filter((g) => g.items.length > 0);
}

export function parseContact(g: Getter): Result<ContactInput> {
  const name = text(g, "name");
  const category = CONTACT_CATEGORIES.find((c) => c.value === text(g, "category"))?.value;
  const phone = normalizeDialNumber(text(g, "phone"));
  const note = text(g, "note");
  const orderRaw = text(g, "sort_order");
  const order = /^\d{1,3}$/.test(orderRaw) ? Number(orderRaw) : NaN;
  const whatsapp = g.get("has_whatsapp") === "on";
  const errors = collect([
    lengthError("Nama kontak", name, 2, 80),
    category ? null : "Pilih kategori.",
    phone ? null : "Nomor telepon harus 3 sampai 15 angka, boleh diawali +.",
    whatsapp && phone && !whatsappUrl(phone) ? "WhatsApp hanya untuk nomor ponsel (diawali 08 atau kode negara, mis. +62)." : null,
    lengthError("Keterangan", note, 0, 200),
    order <= 999 ? null : "Urutan harus 0 sampai 999.",
    g.get("consent") === "on" ? null : "Pastikan nomor ini boleh ditampilkan untuk umum, lalu centang persetujuannya.",
  ]);
  if (errors.length || !category || !phone) return { ok: false, errors };
  return {
    ok: true,
    value: { name, category, phone, has_whatsapp: whatsapp, note: note || null, sort_order: order, is_active: g.get("is_active") === "on" },
  };
}
