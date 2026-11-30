import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { removeGroupMember } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/v1/chat/channels/{id}/leave: keluar dari grup (bukan saluran lingkungan). */
export const POST = withMember(async ({ community, user }, _req, { id }) => {
  if (!isUuid(id) || !(await removeGroupMember(community.id, id, user.id))) {
    return NextResponse.json({ error: "Grup tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
});
