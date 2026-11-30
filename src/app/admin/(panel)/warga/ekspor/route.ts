import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/admin-queries";
import { getAdmin } from "@/lib/auth";
import { isDbConfigured } from "@/lib/db";
import { toCsv } from "@/lib/csv";
import { MEMBER_ROLE_LABEL, canExportResidents, parseDirectoryQuery } from "@/lib/resident";
import { EXPORT_LIMIT, adminExportResidents } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = { active: "Aktif", suspended: "Ditangguhkan", pending: "Menunggu" };
const HEADER = ["Nama", "Nomor HP", "Blok/Jalan", "Nomor rumah", "RT", "RW", "Peran", "Status", "Bergabung"] as const;

/**
 * POST /admin/warga/ekspor (form dari halaman Data warga): unduh CSV warga sesuai filter.
 * POST (bukan GET) agar tidak terpicu tautan dari situs lain; hanya admin lingkungan/super admin; selalu dicatat di audit.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!isDbConfigured()) return NextResponse.json({ error: "DATABASE_URL belum diatur" }, { status: 503 });
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Silakan masuk sebagai admin" }, { status: 401 });
  if (!canExportResidents(admin.role)) {
    return NextResponse.json({ error: "Hanya admin lingkungan yang dapat mengekspor data warga." }, { status: 403 });
  }

  const form = await req.formData();
  const q = parseDirectoryQuery(form.get("q"));
  const rawStatus = String(form.get("status") ?? "");
  const status = rawStatus in STATUS_LABEL ? rawStatus : undefined;

  const rows = await adminExportResidents(admin.community.id, { q, status });
  // Dicatat: siapa, kapan, berapa baris, filter status (kata kunci tidak dicatat karena bisa berupa nama warga).
  await writeAudit(admin.community.id, admin.user.id, "resident.export", "community", admin.community.id, {
    count: String(rows.length),
    status: status ?? "semua",
    filtered_by_text: String(Boolean(q)),
  });

  const csv = toCsv(
    HEADER,
    rows.map((r) => [
      r.full_name,
      r.phone,
      r.address_block,
      r.house_number,
      r.rt,
      r.rw,
      MEMBER_ROLE_LABEL[r.role] ?? r.role,
      STATUS_LABEL[r.status] ?? r.status,
      new Date(r.joined_at).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }),
    ]),
  );
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="data-warga-${day}.csv"`,
      "Cache-Control": "no-store",
      "X-Export-Limit": String(EXPORT_LIMIT),
    },
  });
}
