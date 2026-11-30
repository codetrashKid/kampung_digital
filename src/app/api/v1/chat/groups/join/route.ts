import { NextResponse, type NextRequest } from "next/server";
import { withMember } from "@/lib/api";
import { GROUP_CODE_ERROR, GROUP_CODE_THROTTLE, MAX_GROUP_MEMBERS, parseGroupCode } from "@/lib/chat";
import { joinGroupByCode } from "@/lib/chat-queries";
import { THROTTLE_ERROR, isThrottled } from "@/lib/resident";
import { countFailures, recordFailure } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";

/** POST /api/v1/chat/groups/join {code}: gabung ke grup. Kode salah dibatasi 8 kali per jam per warga. */
export const POST = withMember(async ({ community, user }, req: NextRequest) => {
  let json: unknown;
  try {
    json = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ error: "Isi permintaan harus berupa JSON" }, { status: 400 });
  }
  if (isThrottled(await countFailures("chat-kode", user.id, GROUP_CODE_THROTTLE.windowMinutes), GROUP_CODE_THROTTLE.max)) {
    return NextResponse.json({ error: THROTTLE_ERROR }, { status: 429 });
  }
  const code = parseGroupCode(json && typeof json === "object" ? (json as Record<string, unknown>).code : null);
  const result = code ? await joinGroupByCode(community.id, user.id, code, MAX_GROUP_MEMBERS) : null;
  if (!result) {
    await recordFailure("chat-kode", user.id);
    return NextResponse.json({ error: GROUP_CODE_ERROR }, { status: 404 });
  }
  if (result === "penuh") return NextResponse.json({ error: `Grup sudah penuh (maksimal ${MAX_GROUP_MEMBERS} anggota).` }, { status: 409 });
  return NextResponse.json({ data: result });
});
