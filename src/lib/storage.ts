import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * Penyimpanan foto laporan di Supabase Storage (bucket PRIVAT) lewat REST, tanpa SDK dan tanpa disk server.
 * Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (rahasia, hanya di server), SUPABASE_STORAGE_BUCKET (bawaan report-photos).
 * Tanpa env itu fitur foto mati; sisa aplikasi tetap jalan.
 */

/** Batas ukuran satu foto. Di bawah batas isi permintaan Vercel (4,5 MB); klien mengecilkan foto sebelum mengunggah. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTOS_PER_REPORT = 3;
/** Batas unggahan per jaringan per jam (anti-penyalahgunaan; unggahan yang tidak dipakai laporan jadi sampah). */
export const MAX_UPLOADS_PER_HOUR = 15;
/** Umur tautan baca bertanda tangan. */
export const SIGNED_URL_SECONDS = 3600;

export type PhotoType = { ext: "jpg" | "png" | "webp"; mime: string };

/** Mengenali jenis gambar dari byte awal (bukan dari nama/header klien yang bisa dipalsukan). */
export function sniffImage(bytes: Uint8Array): PhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) return { ext: "png", mime: "image/png" };
  const ascii = (from: number, s: string) => bytes.length >= from + s.length && [...s].every((c, i) => bytes[from + i] === c.charCodeAt(0));
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return { ext: "webp", mime: "image/webp" };
  return null;
}

type StorageConfig = { url: string; key: string; bucket: string };

export function storageConfig(): StorageConfig | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url, key, bucket: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "report-photos" };
}

export const isStorageConfigured = (): boolean => storageConfig() !== null;

const PATH_RE = /^reports\/([0-9a-f-]{36})\/([0-9a-f-]{36})\.(jpg|png|webp)$/;

export function newPhotoPath(communityId: string, ext: PhotoType["ext"]): string {
  return `reports/${communityId}/${randomUUID()}.${ext}`;
}

function sign(communityId: string, path: string): string {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "").update(`photo|${communityId}|${path}`).digest("hex");
}

/** Bukti bahwa path ini diterbitkan server untuk lingkungan ini; mencegah klien melampirkan path sembarang. */
export function photoToken(communityId: string, path: string): string {
  return sign(communityId, path);
}

export function verifyPhotoRef(communityId: string, path: string, token: string): boolean {
  const m = PATH_RE.exec(path);
  if (!m || m[1] !== communityId) return false;
  const a = Buffer.from(sign(communityId, path));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export class StorageError extends Error {}

/** Mengunggah satu berkas ke bucket. Melempar StorageError bila ditolak Storage. */
export async function uploadObject(path: string, body: ArrayBuffer, mime: string): Promise<void> {
  const cfg = storageConfig();
  if (!cfg) throw new StorageError("Storage belum dikonfigurasi");
  const res = await fetch(`${cfg.url}/storage/v1/object/${cfg.bucket}/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.key}`, apikey: cfg.key, "Content-Type": mime, "x-upsert": "false" },
    body,
  });
  if (!res.ok) throw new StorageError(`Unggah ditolak Storage (${res.status})`);
}

/** Tautan baca bertanda tangan untuk banyak path sekaligus. Path yang gagal dilewati. Tanpa Storage: kosong. */
export async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const cfg = storageConfig();
  if (!cfg || paths.length === 0) return out;
  try {
    const res = await fetch(`${cfg.url}/storage/v1/object/sign/${cfg.bucket}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.key}`, apikey: cfg.key, "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: SIGNED_URL_SECONDS, paths }),
    });
    if (!res.ok) return out;
    const rows = (await res.json()) as { path?: string; signedURL?: string | null; error?: string | null }[];
    for (const r of rows) {
      if (r.path && r.signedURL && !r.error) out.set(r.path, `${cfg.url}/storage/v1${r.signedURL}`);
    }
  } catch (err) {
    console.error("Gagal membuat tautan foto", err);
  }
  return out;
}

export type PhotoRef = { path: string; token: string };
