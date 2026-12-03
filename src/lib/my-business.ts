// Logika murni pendaftaran usaha oleh warga: validasi dan aturan pemeriksaan ulang. Tanpa database.
import { collect, isUuid, lengthError, normalizePhone, text, type Getter, type Result } from "./validation";

export const MAX_BUSINESSES_PER_RESIDENT = 3;
export const SUBMIT_LIMIT = { max: 10, windowMinutes: 60 } as const;

export type MyBusinessInput = {
  name: string;
  category_id: string;
  description: string | null;
  address: string | null;
  phone_wa: string | null;
};

export function parseMyBusiness(g: Getter): Result<MyBusinessInput> {
  const name = text(g, "name");
  const category_id = text(g, "category_id");
  const description = text(g, "description");
  const address = text(g, "address");
  const phone = normalizePhone(text(g, "phone_wa"));
  const errors = collect([
    lengthError("Nama usaha", name, 3, 120),
    isUuid(category_id) ? null : "Pilih kategori.",
    lengthError("Deskripsi", description, 10, 2000),
    lengthError("Alamat", address, 0, 255),
    phone === undefined ? "Nomor WhatsApp tidak valid (contoh: 0812-3456-7890)." : null,
    phone && g.get("phone_consent") !== "on" ? "Centang persetujuan agar nomor WhatsApp boleh ditampilkan, atau kosongkan nomornya." : null,
  ]);
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { name, category_id, description: description || null, address: address || null, phone_wa: phone ?? null } };
}

/** Usaha tayang atau menunggu hanya diperiksa ulang bila isinya berubah; yang ditolak atau disembunyikan pengurus selalu diajukan lagi. */
export function needsReview(current: MyBusinessInput & { status: string }, next: MyBusinessInput): boolean {
  if (current.status !== "active" && current.status !== "pending") return true;
  return (["name", "category_id", "description", "address", "phone_wa"] as const).some((k) => current[k] !== next[k]);
}

export function parseRejectionReason(g: Getter): Result<string> {
  const reason = text(g, "reason");
  const error = lengthError("Alasan penolakan", reason, 5, 300);
  return error ? { ok: false, errors: [error] } : { ok: true, value: reason };
}

/** Keterangan status untuk pemilik usaha. */
export function ownerStatusText(status: string, hidden: boolean): string {
  if (status === "pending") return "Menunggu persetujuan pengurus. Belum tampil di direktori.";
  if (status === "rejected") return "Ditolak. Perbaiki lalu kirim ulang.";
  if (status !== "active") return "Disembunyikan oleh pengurus.";
  return hidden ? "Disetujui, tetapi Anda sembunyikan." : "Tampil di direktori.";
}
