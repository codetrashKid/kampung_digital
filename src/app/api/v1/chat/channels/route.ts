import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { ensureDefaultChannels, listMyChannels } from "@/lib/chat-queries";

export const dynamic = "force-dynamic";

/** GET /api/v1/chat/channels: saluran lingkungan dan grup yang saya ikuti (butuh login warga). */
export const GET = withMember(async ({ community, user }) => {
  await ensureDefaultChannels(community.id);
  return NextResponse.json({ data: await listMyChannels(community.id, user.id) });
});
