import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { getChannelAccess, getMessageRef, reportMessage } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/v1/chat/messages/{id}/report: laporkan pesan ke pengurus (satu laporan per warga per pesan). */
export const POST = withMember(async ({ community, user }, _req, { id }) => {
  if (!isUuid(id)) return NextResponse.json({ error: "Pesan tidak ditemukan" }, { status: 404 });
  const msg = await getMessageRef(community.id, id);
  if (!msg || !(await getChannelAccess(community.id, user.id, msg.channel_id))) {
    return NextResponse.json({ error: "Pesan tidak ditemukan" }, { status: 404 });
  }
  await reportMessage(community.id, id, user.id);
  return NextResponse.json({ ok: true }, { status: 201 });
});
