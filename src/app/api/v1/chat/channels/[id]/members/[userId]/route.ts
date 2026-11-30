import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { canManageGroup } from "@/lib/chat";
import { getChannelAccess, getGroupInfo, removeGroupMember } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** DELETE /api/v1/chat/channels/{id}/members/{userId}: pemilik mengeluarkan anggota lain. */
export const DELETE = withMember(async ({ community, user }, _req, { id, userId }) => {
  if (!isUuid(id) || !isUuid(userId) || !(await getChannelAccess(community.id, user.id, id))) {
    return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  }
  const info = await getGroupInfo(community.id, id);
  if (!info) return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  if (!canManageGroup(user.id, info.owner_id) || userId === user.id) {
    return NextResponse.json({ error: "Anda tidak berhak mengeluarkan anggota ini." }, { status: 403 });
  }
  if (!(await removeGroupMember(community.id, id, userId))) {
    return NextResponse.json({ error: "Anggota tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
});
