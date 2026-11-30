import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { canManageGroup } from "@/lib/chat";
import { getChannelAccess, getGroupInfo, setGroupJoinCode } from "@/lib/chat-queries";
import { generateInviteCode } from "@/lib/resident";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/v1/chat/channels/{id}/join-code: pemilik membuat kode gabung baru (kode lama tidak berlaku lagi). */
export const POST = withMember(async ({ community, user }, _req, { id }) => {
  if (!isUuid(id) || !(await getChannelAccess(community.id, user.id, id))) {
    return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  }
  const info = await getGroupInfo(community.id, id);
  if (!info) return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  if (!canManageGroup(user.id, info.owner_id)) {
    return NextResponse.json({ error: "Hanya pemilik grup yang dapat mengubah kode." }, { status: 403 });
  }
  const code = generateInviteCode();
  await setGroupJoinCode(community.id, id, code);
  return NextResponse.json({ data: { join_code: code } });
});
