// Data privat warga: validasi, enkripsi AES-256-GCM, dan penyamaran. Tanpa database.
// Jangan pernah menulis nilai asli ke log atau audit.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { collect, text, type Getter, type Result } from "./validation";

export type PrivateData = { nik: string | null; kk: string | null };

const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Kunci 32 byte dari env PRIVATE_DATA_KEY (64 karakter heksadesimal), atau null bila belum/salah diatur. */
export function privateDataKey(raw = process.env.PRIVATE_DATA_KEY): Buffer | null {
  const v = raw?.trim() ?? "";
  return /^[0-9a-fA-F]{64}$/.test(v) ? Buffer.from(v, "hex") : null;
}

/** Mengikat teks sandi ke pemiliknya: baris yang disalin ke akun lain tidak bisa dibuka. */
const owner = (communityId: string, userId: string) => Buffer.from(`resident-private|${communityId}|${userId}`);

export function encryptPrivateData(data: PrivateData, communityId: string, userId: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(owner(communityId, userId));
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return [VERSION, ...[iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url"))].join(".");
}

/** null bila kunci salah, data diubah, atau milik akun lain. */
export function decryptPrivateData(payload: string, communityId: string, userId: string, key: Buffer): PrivateData | null {
  const [version, iv, tag, body, extra] = payload.split(".");
  if (version !== VERSION || !iv || !tag || !body || extra !== undefined) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: TAG_BYTES });
    decipher.setAAD(owner(communityId, userId));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const plain = Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]);
    const parsed = JSON.parse(plain.toString("utf8")) as PrivateData;
    return { nik: parsed.nik ?? null, kk: parsed.kk ?? null };
  } catch {
    return null;
  }
}

/** 3174••••••••0001 */
export function maskNumber(value: string | null): string | null {
  return value ? value.slice(0, 4) + "•".repeat(Math.max(value.length - 8, 0)) + value.slice(-4) : null;
}

/** Isian kosong berarti "jangan ubah" (null). Spasi, titik, dan tanda hubung diabaikan. */
export function parsePrivateData(g: Getter): Result<PrivateData> {
  const clean = (name: string) => text(g, name).replace(/[\s.-]/g, "");
  const nik = clean("nik");
  const kk = clean("kk");
  const valid = (v: string) => v === "" || /^\d{16}$/.test(v);
  const errors = collect([
    valid(nik) ? null : "NIK harus 16 angka.",
    valid(kk) ? null : "Nomor KK harus 16 angka.",
    nik || kk ? null : "Isi NIK atau nomor KK.",
    g.get("consent") === "on" ? null : "Centang persetujuan penyimpanan data.",
  ]);
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { nik: nik || null, kk: kk || null } };
}

/** Gabungkan isian baru dengan yang tersimpan: isian kosong mempertahankan nilai lama. */
export function mergePrivateData(old: PrivateData | null, next: PrivateData): PrivateData {
  return { nik: next.nik ?? old?.nik ?? null, kk: next.kk ?? old?.kk ?? null };
}
