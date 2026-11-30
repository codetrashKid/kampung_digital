// Logika murni chat: validasi pesan, kursor, dan hak akses. Tanpa database.
import { normalizeInviteCode } from "./resident";
import { lengthError, type Result } from "./validation";

export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_MESSAGES_PER_MINUTE = 10;
export const DEFAULT_PAGE = 50;
export const MAX_PAGE = 100;

/** Saluran bawaan tiap lingkungan (dibuat otomatis saat pertama diakses). */
export const DEFAULT_CHANNELS = [
  { slug: "pengumuman", name: "Pengumuman RT", staff_only_write: true },
  { slug: "obrolan", name: "Obrolan Warga", staff_only_write: false },
] as const;

export const CHAT_THROTTLE_ERROR = "Terlalu banyak pesan dalam semenit. Tunggu sebentar lalu coba lagi.";

/** Pesan: dipangkas, karakter kontrol (selain baris baru) dibuang, 1 sampai 2000 karakter. */
export function parseMessageBody(raw: unknown): Result<string> {
  if (typeof raw !== "string") return { ok: false, errors: ["Pesan wajib diisi."] };
  // eslint-disable-next-line no-control-regex
  const body = raw.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (!body) return { ok: false, errors: ["Pesan wajib diisi."] };
  if (body.length > MAX_MESSAGE_LENGTH) return { ok: false, errors: [`Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter.`] };
  return { ok: true, value: body };
}

/** Kursor/ID berupa bilangan bulat positif; null bila tidak valid. */
export function parseSeq(raw: string | null): number | null {
  if (raw === null || !/^\d{1,15}$/.test(raw)) return null;
  const n = Number(raw);
  return n > 0 ? n : null;
}

export function clampPageSize(raw: string | null): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return DEFAULT_PAGE;
  return Math.min(n, MAX_PAGE);
}

/** Pengurus, admin lingkungan, dan super admin platform dianggap staf chat. */
export function isChatStaff(role: string, platformRole: string): boolean {
  return platformRole === "super_admin" || role === "pengurus" || role === "admin_lingkungan";
}

export function canWriteChannel(channel: { staff_only_write: boolean }, staff: boolean): boolean {
  return !channel.staff_only_write || staff;
}

/** Penulis boleh menghapus pesannya sendiri; staf boleh menghapus pesan siapa pun (moderasi). */
export function canDeleteMessage(actorId: string, staff: boolean, senderId: string | null): boolean {
  return staff || (senderId !== null && senderId === actorId);
}

export function isRateLimited(recentCount: number): boolean {
  return recentCount >= MAX_MESSAGES_PER_MINUTE;
}

// ---------- Moderasi ----------

/** Pilihan lama bisu (hari) yang tersedia bagi pengurus. */
export const MUTE_DAYS = [1, 7, 30] as const;
export const MUTED_ERROR = "Anda sedang dibisukan oleh pengurus dan belum bisa mengirim pesan.";

/** Lama bisu (hari) dari input form; null bila bukan salah satu pilihan. */
export function parseMuteDays(raw: unknown): number | null {
  const n = typeof raw === "string" ? Number(raw) : NaN;
  return (MUTE_DAYS as readonly number[]).includes(n) ? n : null;
}

/** Masih dibisukan bila batas waktunya belum lewat. */
export function isMuted(mutedUntil: Date | null, now: Date = new Date()): boolean {
  return mutedUntil !== null && mutedUntil.getTime() > now.getTime();
}

// ---------- Grup ----------

export const MAX_OWNED_GROUPS = 5;
export const MAX_GROUP_MEMBERS = 100;
/** Kode gabung salah per warga dalam 60 menit (mencegah tebak-tebakan kode). */
export const GROUP_CODE_THROTTLE = { max: 8, windowMinutes: 60 } as const;
/** Laporan pesan per warga per jam (mencegah banjir antrean moderasi). */
export const REPORT_THROTTLE = { max: 20, windowMinutes: 60 } as const;
export const GROUP_CODE_ERROR = "Kode grup tidak valid atau grup sudah tidak ada.";

/** Nama grup: 3 sampai 60 karakter, spasi berlebih dirapikan. */
export function parseGroupName(raw: unknown): Result<string> {
  if (typeof raw !== "string") return { ok: false, errors: ["Nama grup wajib diisi."] };
  // eslint-disable-next-line no-control-regex
  const name = raw.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  const err = lengthError("Nama grup", name, 3, 60);
  return err ? { ok: false, errors: [err] } : { ok: true, value: name };
}

/** Kode gabung grup (format sama dengan kode undangan); null bila bentuknya tidak sah. */
export function parseGroupCode(raw: unknown): string | null {
  return typeof raw === "string" ? normalizeInviteCode(raw) : null;
}

/** Hanya pembuat (atau pewaris setelah pembuat keluar) yang mengelola grup. Pengurus tidak membaca/mengelola grup privat. */
export function canManageGroup(actorId: string, ownerId: string | null): boolean {
  return ownerId !== null && ownerId === actorId;
}
