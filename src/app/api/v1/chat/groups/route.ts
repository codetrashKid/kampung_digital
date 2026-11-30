import { NextResponse, type NextRequest } from "next/server";
import { withMember } from "@/lib/api";
import { MAX_OWNED_GROUPS, parseGroupName } from "@/lib/chat";
import { countOwnedGroups, createGroup } from "@/lib/chat-queries";
import { generateInviteCode } from "@/lib/resident";

export const dynamic = "force-dynamic";

/** POST /api/v1/chat/groups {name}: buat grup. Pembuat menjadi anggota/pemilik; maksimal 5 grup per warga. */
export const POST = withMember(async ({ community, user }, req: NextRequest) => {
  let json: unknown;
  try {
    json = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ error: "Isi permintaan harus berupa JSON" }, { status: 400 });
  }
  const parsed = parseGroupName(json && typeof json === "object" ? (json as Record<string, unknown>).name : null);
  if (!parsed.ok) return NextResponse.json({ error: parsed.errors[0] }, { status: 400 });
  if ((await countOwnedGroups(community.id, user.id)) >= MAX_OWNED_GROUPS) {
    return NextResponse.json({ error: `Anda sudah membuat ${MAX_OWNED_GROUPS} grup (batas maksimal).` }, { status: 403 });
  }
  const group = await createGroup(community.id, user.id, parsed.value, generateInviteCode());
  return NextResponse.json({ data: group }, { status: 201 });
});
