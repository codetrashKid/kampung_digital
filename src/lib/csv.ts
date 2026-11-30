// Pembuat CSV sederhana yang aman dibuka di Excel/Sheets. Tanpa dependensi.

/**
 * Satu sel CSV. Nilai yang diawali = + - @ (atau tab/CR) diberi tanda petik di depan agar tidak dijalankan
 * sebagai rumus oleh aplikasi spreadsheet (CSV/formula injection); lalu diberi tanda kutip bila perlu.
 */
export function csvCell(value: string | number | boolean | Date | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Baris + header menjadi teks CSV (pemisah koma, baris baru CRLF), diawali BOM UTF-8 agar Excel membaca huruf dengan benar. */
export function toCsv(header: readonly string[], rows: ReadonlyArray<ReadonlyArray<Parameters<typeof csvCell>[0]>>): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}
