// Kebijakan retensi chat: menghapus permanen pesan lama. DEFAULT HANYA MENGHITUNG (dry-run).
// Pakai: npm run chat:purge                (hitung saja)
//        npm run chat:purge -- --apply     (hapus permanen; tidak bisa dibatalkan)
//        npm run chat:purge -- --days=180  (ubah masa simpan pesan aktif, minimal 30 hari)
//
// Aturan:
//  - Pesan aktif disimpan 365 hari sejak dikirim.
//  - Pesan yang sudah dihapus (soft delete) dihapus permanen setelah 30 hari.
//  - Pesan yang masih punya laporan belum ditinjau tidak pernah dihapus.
import postgres from "postgres";
import { fileURLToPath } from "node:url";

export const DEFAULT_RETENTION_DAYS = 365;
export const MIN_RETENTION_DAYS = 30;
export const DELETED_GRACE_DAYS = 30;

/** Membaca argumen CLI; melempar Error bila tidak valid. */
export function parseArgs(argv) {
  let apply = false;
  let days = DEFAULT_RETENTION_DAYS;
  for (const a of argv) {
    if (a === "--apply") apply = true;
    else if (a.startsWith("--days=")) {
      const v = a.slice("--days=".length);
      if (!/^\d{1,5}$/.test(v) || Number(v) < MIN_RETENTION_DAYS) {
        throw new Error(`--days harus bilangan bulat minimal ${MIN_RETENTION_DAYS}.`);
      }
      days = Number(v);
    } else throw new Error(`Argumen tidak dikenal: ${a}`);
  }
  return { apply, days };
}

const WHERE = (sql, days) => sql`
  ((deleted_at is null and created_at < now() - make_interval(days => ${days}))
    or (deleted_at is not null and deleted_at < now() - make_interval(days => ${DELETED_GRACE_DAYS})))
  and not exists (
    select 1 from chat_message_reports r where r.message_id = chat_messages.id and r.resolved_at is null)`;

async function main() {
  const { apply, days } = parseArgs(process.argv.slice(2));
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi. Salin .env.example menjadi .env.local lalu isi nilainya.");
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  try {
    const [{ n }] = await sql`select count(*)::int as n from chat_messages where ${WHERE(sql, days)}`;
    console.log(`Pesan yang memenuhi syarat dihapus: ${n} (aktif > ${days} hari, atau dihapus > ${DELETED_GRACE_DAYS} hari).`);
    if (!apply) {
      console.log("Dry-run: tidak ada yang dihapus. Tambahkan --apply untuk menghapus permanen.");
    } else {
      const rows = await sql`delete from chat_messages where ${WHERE(sql, days)} returning id`;
      console.log(`Dihapus permanen: ${rows.length} pesan.`);
    }
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error("Gagal:", err.message);
    process.exitCode = 1;
  });
}
