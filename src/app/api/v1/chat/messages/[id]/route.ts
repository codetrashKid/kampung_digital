import { NextResponse } from "next/server";
import { writeAudit } from "@/lib/admin-queries";
import { withMember } from "@/lib/api";
import { canDeleteMessage, isChatStaff } from "@/lib/chat";
import { deleteMessage, getChannelAccess, getMessageRef } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** DELETE /api/v1/chat/messages/{id}: penulis menghapus pesannya; pengurus menghapus pesan siapa pun (dicatat di audit). */
export const DELETE = withMember(async ({ community, user, role }, _req, { id }) => {
  if (!isUuid(id)) return NextResponse.json({ error: "Pesan tidak ditemukan" }, { status: 404 });
  const msg = await getMessageRef(community.id, id);
  if (!msg || !(await getChannelAccess(community.id, user.id, msg.channel_id))) {
    return NextResponse.json({ error: "Pesan tidak ditemukan" }, { status: 404 });
  }
  if (!canDeleteMessage(user.id, isChatStaff(role, user.platform_role), msg.sender_id)) {
    return NextResponse.json({ error: "Anda tidak berhak menghapus pesan ini." }, { status: 403 });
  }
  await deleteMessage(community.id, id, user.id);
  if (msg.sender_id !== user.id) await writeAudit(community.id, user.id, "chat.message.delete", "chat_message", id);
  return NextResponse.json({ ok: true });
});
