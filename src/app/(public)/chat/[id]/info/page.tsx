import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import GroupInfoPanel from "@/components/GroupInfoPanel";
import { requireMember } from "@/lib/auth";
import { canManageGroup } from "@/lib/chat";
import { getChannelAccess, getGroupInfo } from "@/lib/chat-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Info Grup", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }> };

export default async function GroupInfoPage({ params }: Props) {
  const { user, community } = await requireMember();
  const { id } = await params;
  if (!isUuid(id) || !(await getChannelAccess(community.id, user.id, id))) notFound();
  const info = await getGroupInfo(community.id, id);
  if (!info) notFound();
  const isOwner = canManageGroup(user.id, info.owner_id);

  return (
    <div className="narrow">
      <p className="crumb"><Link href={`/chat/${id}`}>← Kembali ke grup</Link></p>
      <h1>{info.name}</h1>
      <GroupInfoPanel channelId={id} me={user.id} members={info.members} isOwner={isOwner} joinCode={isOwner ? info.join_code : null} />
    </div>
  );
}
