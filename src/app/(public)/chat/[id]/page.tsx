import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ChatRoom, { type ChatMessageView } from "@/components/ChatRoom";
import { requireMember } from "@/lib/auth";
import { DEFAULT_PAGE, canWriteChannel, isChatStaff, isMuted } from "@/lib/chat";
import { getChannelAccess, getMutedUntil, listMessages } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chat", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }> };

export default async function ChatRoomPage({ params }: Props) {
  const { user, community, role } = await requireMember();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const channel = await getChannelAccess(community.id, user.id, id);
  if (!channel) notFound();

  const rows = await listMessages(community.id, id, { after: null, before: null, limit: DEFAULT_PAGE });
  const initial: ChatMessageView[] = rows.map((m) => ({
    id: m.id,
    seq: m.seq,
    sender_id: m.sender_id,
    sender_name: m.sender_name,
    body: m.body,
    created_at: new Date(m.created_at).toISOString(),
  }));
  const staff = isChatStaff(role, user.platform_role);
  const muted = isMuted(await getMutedUntil(community.id, user.id));

  return (
    <div className="narrow">
      <p className="crumb"><Link href="/chat">← Semua percakapan</Link></p>
      <div className="cta-row">
        <h1>{channel.name}</h1>
        {channel.kind === "grup" && <Link href={`/chat/${id}/info`} className="btn btn-light btn-sm">Info grup</Link>}
      </div>
      <ChatRoom channelId={id} initial={initial} me={user.id} staff={staff} canWrite={!muted && canWriteChannel(channel, staff)} muted={muted} />
    </div>
  );
}
