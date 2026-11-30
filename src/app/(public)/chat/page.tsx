import type { Metadata } from "next";
import Link from "next/link";
import GroupTools from "@/components/GroupTools";
import Icon from "@/components/Icon";
import { requireMember } from "@/lib/auth";
import { ensureDefaultChannels, listMyChannels } from "@/lib/chat-queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chat Warga", robots: { index: false, follow: false } };

const fmt = (d: Date | null) =>
  d ? new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "";

export default async function ChatListPage() {
  const { user, community } = await requireMember();
  await ensureDefaultChannels(community.id);
  const channels = await listMyChannels(community.id, user.id);

  return (
    <div className="narrow">
      <h1>Chat Warga</h1>
      <p className="muted">Ngobrol dengan warga {community.name}. Hanya warga yang sudah masuk yang dapat membaca.</p>
      <ul className="chat-list">
        {channels.map((c) => (
          <li key={c.id}>
            <Link href={`/chat/${c.id}`} className="chat-item">
              <Icon name={c.staff_only_write ? "megaphone" : c.kind === "grup" ? "users" : "chat"} size={24} />
              <span className="chat-item-main">
                <strong>{c.name}</strong>
                <small>{c.last_message_preview ?? (c.staff_only_write ? "Pengumuman dari pengurus" : "Belum ada pesan")}</small>
              </span>
              <span className="chat-item-side">
                {c.last_message_at && <small>{fmt(c.last_message_at)}</small>}
                {c.unread > 0 && <span className="badge" aria-label={`${c.unread} pesan belum dibaca`}>{c.unread >= 100 ? "99+" : c.unread}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <GroupTools />
    </div>
  );
}
