import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { REPORT_THROTTLE } from "@/lib/chat";
import { THROTTLE_ERROR, isThrottled } from "@/lib/resident";
import { countFailures, recordFailure } from "@/lib/resident-queries";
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
  // Pembatasan laju memakai catatan auth_attempts (satu baris per laporan) tanpa state di server.
  if (isThrottled(await countFailures("chat-lapor", user.id, REPORT_THROTTLE.windowMinutes), REPORT_THROTTLE.max)) {
    return NextResponse.json({ error: THROTTLE_ERROR }, { status: 429 });
  }
  await recordFailure("chat-lapor", user.id);
  await reportMessage(community.id, id, user.id);
  return NextResponse.json({ ok: true }, { status: 201 });
});
