import { NextResponse, type NextRequest } from "next/server";
import { isDbConfigured } from "./db";
import { getMember, type MemberContext } from "./auth";
import { getCurrentCommunity, type Community } from "./queries";

/** Cache CDN singkat untuk data publik yang dibaca banyak klien (web dan mobile). */
export const PUBLIC_CACHE = { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60" };

type Handler = (community: Community, req: NextRequest) => Promise<NextResponse>;

/**
 * Pembungkus endpoint /api/v1 publik: 503 tanpa DATABASE_URL, 404 bila lingkungan tidak ada,
 * 500 tanpa membocorkan detail error. Logika bisnis tetap di server (satu API untuk web dan mobile).
 */
export function withCommunity(handler: Handler) {
  return async (req: NextRequest): Promise<NextResponse> => {
    if (!isDbConfigured()) return NextResponse.json({ error: "DATABASE_URL belum diatur" }, { status: 503 });
    try {
      const community = await getCurrentCommunity();
      if (!community) return NextResponse.json({ error: "Lingkungan tidak ditemukan" }, { status: 404 });
      return await handler(community, req);
    } catch (err) {
      console.error(err);
      return NextResponse.json({ error: "Terjadi kesalahan pada server" }, { status: 500 });
    }
  };
}

/** Membaca isi permintaan sebagai objek JSON (maks. `maxBytes`). Mengembalikan objek, atau respons kesalahan 400/413 siap kirim. */
export async function readJsonObject(req: NextRequest, maxBytes = 4_000): Promise<Record<string, unknown> | NextResponse> {
  const raw = await req.text();
  if (raw.length > maxBytes) return NextResponse.json({ error: "Data terlalu besar" }, { status: 413 });
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bukan objek");
    return parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Isi permintaan harus berupa JSON" }, { status: 400 });
  }
}

type MemberHandler =(member: MemberContext, req: NextRequest, params: Record<string, string>) => Promise<NextResponse>;

/**
 * Pembungkus endpoint /api/v1 khusus warga login (cookie sesi): 401 bila belum login atau bukan anggota aktif.
 * Dipakai fitur chat. `params` berisi segmen dinamis rute.
 */
export function withMember(handler: MemberHandler) {
  return async (req: NextRequest, ctx: { params: Promise<Record<string, string>> }): Promise<NextResponse> => {
    if (!isDbConfigured()) return NextResponse.json({ error: "DATABASE_URL belum diatur" }, { status: 503 });
    try {
      const member = await getMember();
      if (!member) return NextResponse.json({ error: "Silakan masuk terlebih dahulu" }, { status: 401, headers: { "Cache-Control": "no-store" } });
      const res = await handler(member, req, await ctx.params);
      res.headers.set("Cache-Control", "no-store");
      return res;
    } catch (err) {
      console.error(err);
      return NextResponse.json({ error: "Terjadi kesalahan pada server" }, { status: 500 });
    }
  };
}
