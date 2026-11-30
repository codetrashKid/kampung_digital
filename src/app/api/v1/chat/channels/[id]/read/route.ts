import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { getChannelAccess, markChannelRead } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/v1/chat/channels/{id}/read: tandai kanal terbaca sampai pesan terbaru. */
export const POST = withMember(async ({ community, user }, _req, { id }) => {
  if (!isUuid(id)) return NextResponse.json({ error: "Kanal tidak ditemukan" }, { status: 404 });
  if (!(await getChannelAccess(community.id, user.id, id))) return NextResponse.json({ error: "Kanal tidak ditemukan" }, { status: 404 });
  await markChannelRead(community.id, id, user.id);
  return NextResponse.json({ ok: true });
});
