import { createHash } from "node:crypto";
import { writeAudit } from "./admin-queries";
import { countRecentReportsByIp, createReport, listReportPhotoPaths } from "./queries";
import { MAX_PHOTOS_PER_REPORT, signedUrls, verifyPhotoRef, type PhotoRef } from "./storage";
import type { ReportInput } from "./validation";

export const MAX_REPORTS_PER_HOUR = 5;

/** Hash IP + rahasia server: cukup untuk membatasi spam tanpa menyimpan IP asli. */
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${process.env.AUTH_SECRET ?? ""}|${ip}`).digest("hex");
}

/**
 * Menyimpan laporan dari form publik (web) atau aplikasi mobile, dengan batas per jam per jaringan.
 * Mengembalikan "throttled" bila jaringan itu sudah mengirim terlalu banyak laporan.
 */
export async function submitPublicReport(
  communityId: string,
  value: ReportInput,
  ip: string | null,
  photos: PhotoRef[] = [],
): Promise<"ok" | "throttled" | "bad_photo"> {
  if (photos.length > MAX_PHOTOS_PER_REPORT || !photos.every((p) => verifyPhotoRef(communityId, p.path, p.token))) {
    return "bad_photo";
  }
  const ipHash = ip ? hashIp(ip) : null;
  if (ipHash && (await countRecentReportsByIp(ipHash)) >= MAX_REPORTS_PER_HOUR) return "throttled";
  const id = await createReport(communityId, value, ipHash, photos.map((p) => p.path));
  await writeAudit(communityId, null, "report.create", "report", id);
  return "ok";
}

/**
 * Menambahkan `photos` (tautan baca bertanda tangan, berumur 1 jam) ke daftar laporan. Hanya dipanggil untuk
 * laporan yang boleh dilihat peminta (publik: yang disetujui; admin: lingkungannya sendiri).
 */
export async function withPhotoUrls<T extends { id: string }>(communityId: string, reports: T[]): Promise<(T & { photos: string[] })[]> {
  const paths = await listReportPhotoPaths(communityId, reports.map((r) => r.id));
  const urls = await signedUrls([...paths.values()].flat());
  return reports.map((r) => ({
    ...r,
    photos: (paths.get(r.id) ?? []).map((p) => urls.get(p)).filter((u): u is string => !!u),
  }));
}
