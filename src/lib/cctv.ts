// Logika murni CCTV: validasi form pengurus dan contoh konfigurasi perangkat perekam. Tanpa database.
import { collect, lengthError, text, type Getter, type Result } from "./validation";

export const MAX_RETENTION_DAYS = 365;

export type CameraInput = {
  name: string;
  location_text: string | null;
  stream_key: string;
  view_url: string | null;
  record_enabled: boolean;
  retention_days: number;
  is_active: boolean;
};

const STREAM_KEY_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;

/** Alamat jaringan lokal/privat (termasuk rentang Tailscale 100.64.0.0/10), tempat http masih diterima. */
function isPrivateHost(host: string): boolean {
  if (host === "localhost") return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 100 && b >= 64 && b <= 127);
}

/** Pesan kesalahan alamat tonton, atau null bila boleh dipakai. */
export function viewUrlError(raw: string): string | null {
  if (raw.length > 300) return "Alamat tonton maksimal 300 karakter.";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "Alamat tonton tidak valid (contoh: http://localhost:8888/rumah).";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "Alamat tonton harus diawali http:// atau https:// (alamat rtsp:// tidak bisa dibuka di browser).";
  if (url.username || url.password) return "Alamat tonton tidak boleh memuat nama pengguna atau sandi.";
  if (url.protocol === "http:" && !isPrivateHost(url.hostname)) return "Alamat di internet wajib memakai https://. http:// hanya untuk jaringan lokal.";
  return null;
}

/** Hanya alamat https yang bisa ditanam: browser memblokir isi http di halaman https. */
export function canEmbed(viewUrl: string): boolean {
  return viewUrlError(viewUrl) === null && new URL(viewUrl).protocol === "https:";
}

export function parseCamera(g: Getter): Result<CameraInput> {
  const name = text(g, "name");
  const location = text(g, "location_text");
  const key = text(g, "stream_key").toLowerCase();
  const viewUrl = text(g, "view_url");
  const record = g.get("record_enabled") === "on";
  const daysRaw = text(g, "retention_days");
  const days = /^\d{1,3}$/.test(daysRaw) ? Number(daysRaw) : NaN;
  const errors = collect([
    lengthError("Nama kamera", name, 2, 80),
    lengthError("Lokasi", location, 0, 150),
    STREAM_KEY_RE.test(key) ? null : "Kode siaran harus 2 sampai 40 karakter: huruf kecil, angka, atau tanda hubung.",
    viewUrl ? viewUrlError(viewUrl) : null,
    days <= MAX_RETENTION_DAYS ? null : `Hapus otomatis harus 0 sampai ${MAX_RETENTION_DAYS} hari.`,
  ]);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      location_text: location || null,
      stream_key: key,
      view_url: viewUrl || null,
      record_enabled: record,
      retention_days: days,
      is_active: g.get("is_active") === "on",
    },
  };
}

export function retentionLabel(record: boolean, days: number): string {
  if (!record) return "Tidak direkam";
  return days === 0 ? "Direkam, tidak dihapus otomatis" : `Direkam, dihapus setelah ${days} hari`;
}

/** Potongan `paths:` untuk mediamtx.yml. Kode verifikasi dan IP sengaja berupa isian yang diganti di perangkat. */
export function mediamtxSnippet(c: Pick<CameraInput, "stream_key" | "record_enabled" | "retention_days">): string {
  return [
    "paths:",
    `  ${c.stream_key}:`,
    "    source: rtsp://admin:KODE_VERIFIKASI@IP_KAMERA:554/h264/ch1/sub/av_stream",
    "    rtspTransport: tcp",
    `    record: ${c.record_enabled ? "yes" : "no"}`,
    `    recordDeleteAfter: ${c.retention_days === 0 ? "0s" : `${c.retention_days}d`}`,
  ].join("\n");
}
