import { NextResponse, type NextRequest } from "next/server";
import { readJsonObject, withMember } from "@/lib/api";
import { parseDeviceToken, parsePlatform, removeDeviceToken, saveDeviceToken } from "@/lib/push-queries";

export const dynamic = "force-dynamic";

/** POST /api/v1/devices {token, platform}: daftarkan perangkat untuk notifikasi push (warga login). */
export const POST = withMember(async ({ community, user }, req: NextRequest) => {
  const body = await readJsonObject(req);
  if (body instanceof NextResponse) return body;
  const token = parseDeviceToken(body.token);
  const platform = parsePlatform(body.platform);
  if (!token || !platform) return NextResponse.json({ error: "Token atau platform tidak valid" }, { status: 400 });
  await saveDeviceToken(community.id, user.id, token, platform);
  return NextResponse.json({ data: { registered: true } }, { status: 201 });
});

/** DELETE /api/v1/devices {token}: hentikan notifikasi ke perangkat ini (dipanggil saat keluar). */
export const DELETE = withMember(async ({ community, user }, req: NextRequest) => {
  const body = await readJsonObject(req);
  if (body instanceof NextResponse) return body;
  const token = parseDeviceToken(body.token);
  if (!token) return NextResponse.json({ error: "Token tidak valid" }, { status: 400 });
  await removeDeviceToken(community.id, user.id, token);
  return NextResponse.json({ data: { registered: false } });
});
