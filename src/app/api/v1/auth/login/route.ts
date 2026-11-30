import { NextResponse, type NextRequest } from "next/server";
import { getAuthSecret, isAuthConfigured } from "@/lib/auth";
import { isDbConfigured } from "@/lib/db";
import { getCurrentCommunity } from "@/lib/queries";
import { clientIp } from "@/lib/request";
import { authenticateResident } from "@/lib/resident-auth";
import { getMyAccount } from "@/lib/resident-queries";
import { SESSION_TTL_MS, createSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 2_000;

/**
 * POST /api/v1/auth/login {phone, password}: login warga untuk aplikasi mobile.
 * Membalas token sesi (dipakai sebagai `Authorization: Bearer`); aturan dan pembatasan percobaan sama dengan web.
 * Token stateless: "keluar" berarti klien membuangnya; token berlaku maksimal 7 hari.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const headers = { "Cache-Control": "no-store" };
  if (!isDbConfigured() || !isAuthConfigured()) {
    return NextResponse.json({ error: "Layanan belum siap" }, { status: 503, headers });
  }
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "Data terlalu besar" }, { status: 413, headers });
    let json: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bukan objek");
      json = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Isi permintaan harus berupa JSON" }, { status: 400, headers });
    }

    const result = await authenticateResident(json.phone, json.password, await clientIp(), "app");
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers });

    const community = await getCurrentCommunity();
    const acc = community ? await getMyAccount(community.id, result.userId) : null;
    if (!community || !acc) return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 403, headers });

    const now = Date.now();
    return NextResponse.json(
      {
        token: createSessionToken(result.userId, getAuthSecret(), now),
        expires_at: new Date(now + SESSION_TTL_MS).toISOString(),
        user: { id: acc.id, full_name: acc.full_name, role: acc.role },
      },
      { headers },
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Terjadi kesalahan pada server" }, { status: 500, headers });
  }
}
