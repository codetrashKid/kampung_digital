import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { canManageGroup } from "@/lib/chat";
import { getChannelAccess, getGroupInfo } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/v1/chat/channels/{id}/info: info grup + anggota. Kode gabung hanya untuk pemilik grup. */
export const GET = withMember(async ({ community, user }, _req, { id }) => {
  if (!isUuid(id) || !(await getChannelAccess(community.id, user.id, id))) {
    return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  }
  const info = await getGroupInfo(community.id, id);
  if (!info) return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  const isOwner = canManageGroup(user.id, info.owner_id);
  return NextResponse.json({
    data: { id: info.id, name: info.name, members: info.members, is_owner: isOwner, join_code: isOwner ? info.join_code : null },
  });
});
