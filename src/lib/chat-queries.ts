// Query chat. Semua query memfilter community_id (aturan multi-tenant).
import { DEFAULT_CHANNELS } from "./chat";
import { getDb } from "./db";

export type ChannelSummary = {
  id: string;
  kind: "saluran" | "grup";
  slug: string | null;
  name: string;
  staff_only_write: boolean;
  unread: number;
  last_message_at: Date | null;
  last_message_preview: string | null;
};

export type ChatMessage = {
  id: string;
  seq: number;
  channel_id: string;
  sender_id: string | null;
  sender_name: string;
  body: string;
  created_at: Date;
};

/** Membuat saluran bawaan bila belum ada (aman dipanggil berulang). */
export async function ensureDefaultChannels(communityId: string): Promise<void> {
  const sql = getDb();
  for (const c of DEFAULT_CHANNELS) {
    await sql`
      insert into chat_channels (community_id, kind, slug, name, staff_only_write)
      values (${communityId}, 'saluran', ${c.slug}, ${c.name}, ${c.staff_only_write})
      on conflict (community_id, slug) where slug is not null and deleted_at is null do nothing`;
  }
}

/** Saluran (semua warga aktif) + grup yang diikuti, dengan jumlah belum dibaca (maks 100) dan pesan terakhir. */
export async function listMyChannels(communityId: string, userId: string): Promise<ChannelSummary[]> {
  const sql = getDb();
  const rows = await sql<ChannelSummary[]>`
    select c.id, c.kind, c.slug, c.name, c.staff_only_write,
           (select count(*)::int from (
              select 1 from chat_messages m
              where m.community_id = c.community_id and m.channel_id = c.id and m.deleted_at is null
                and m.seq > coalesce(cm.last_read_seq, 0) and m.sender_id is distinct from ${userId}
              limit 100) t) as unread,
           lm.created_at as last_message_at, left(lm.body, 80) as last_message_preview
    from chat_channels c
    left join chat_members cm on cm.channel_id = c.id and cm.user_id = ${userId} and cm.community_id = c.community_id
    left join lateral (
      select m.created_at, m.body from chat_messages m
      where m.community_id = c.community_id and m.channel_id = c.id and m.deleted_at is null
      order by m.seq desc limit 1) lm on true
    where c.community_id = ${communityId} and c.deleted_at is null
      and (c.kind = 'saluran' or cm.user_id is not null)
    order by c.kind, c.created_at`;
  return rows;
}

export type ChannelAccess = { id: string; kind: "saluran" | "grup"; name: string; staff_only_write: boolean };

/** Kanal bila warga berhak mengaksesnya (saluran: semua warga aktif; grup: hanya anggota), selain itu null. */
export async function getChannelAccess(communityId: string, userId: string, channelId: string): Promise<ChannelAccess | null> {
  const sql = getDb();
  const rows = await sql<ChannelAccess[]>`
    select c.id, c.kind, c.name, c.staff_only_write
    from chat_channels c
    where c.id = ${channelId} and c.community_id = ${communityId} and c.deleted_at is null
      and (c.kind = 'saluran' or exists (
        select 1 from chat_members cm where cm.channel_id = c.id and cm.user_id = ${userId} and cm.community_id = c.community_id))`;
  return rows[0] ?? null;
}

/**
 * Pesan satu kanal, urut lama ke baru. `after` = hanya yang lebih baru dari seq itu (polling);
 * `before` = halaman lebih lama; tanpa keduanya = pesan terbaru.
 */
export async function listMessages(
  communityId: string,
  channelId: string,
  opts: { after: number | null; before: number | null; limit: number },
): Promise<ChatMessage[]> {
  const sql = getDb();
  if (opts.after !== null) {
    return sql<ChatMessage[]>`
      select m.id, m.seq::int as seq, m.channel_id, m.sender_id,
             coalesce(nullif(u.full_name, ''), 'Warga') as sender_name, m.body, m.created_at
      from chat_messages m left join users u on u.id = m.sender_id
      where m.community_id = ${communityId} and m.channel_id = ${channelId} and m.deleted_at is null
        and m.seq > ${opts.after}
      order by m.seq asc limit ${opts.limit}`;
  }
  const rows = await sql<ChatMessage[]>`
    select m.id, m.seq::int as seq, m.channel_id, m.sender_id,
           coalesce(nullif(u.full_name, ''), 'Warga') as sender_name, m.body, m.created_at
    from chat_messages m left join users u on u.id = m.sender_id
    where m.community_id = ${communityId} and m.channel_id = ${channelId} and m.deleted_at is null
      and (${opts.before}::bigint is null or m.seq < ${opts.before})
    order by m.seq desc limit ${opts.limit}`;
  return rows.reverse();
}

export async function countRecentMessages(communityId: string, userId: string, seconds: number): Promise<number> {
  const sql = getDb();
  const rows = await sql<{ n: number }[]>`
    select count(*)::int as n from chat_messages
    where community_id = ${communityId} and sender_id = ${userId}
      and created_at > now() - make_interval(secs => ${seconds})`;
  return rows[0]?.n ?? 0;
}

export async function insertMessage(communityId: string, channelId: string, senderId: string, body: string): Promise<ChatMessage> {
  const sql = getDb();
  const rows = await sql<ChatMessage[]>`
    with ins as (
      insert into chat_messages (community_id, channel_id, sender_id, body)
      values (${communityId}, ${channelId}, ${senderId}, ${body})
      returning id, seq, channel_id, sender_id, body, created_at)
    select ins.id, ins.seq::int as seq, ins.channel_id, ins.sender_id,
           coalesce(nullif(u.full_name, ''), 'Warga') as sender_name, ins.body, ins.created_at
    from ins left join users u on u.id = ins.sender_id`;
  return rows[0];
}

/** Tandai kanal terbaca sampai pesan terbaru; membuat baris keanggotaan bila belum ada (saluran). */
export async function markChannelRead(communityId: string, channelId: string, userId: string): Promise<void> {
  const sql = getDb();
  await sql`
    insert into chat_members (channel_id, user_id, community_id, last_read_seq)
    values (${channelId}, ${userId}, ${communityId},
      coalesce((select max(seq) from chat_messages where community_id = ${communityId} and channel_id = ${channelId}), 0))
    on conflict (channel_id, user_id) do update set last_read_seq = greatest(chat_members.last_read_seq, excluded.last_read_seq)`;
}

export type MessageRef = { id: string; channel_id: string; sender_id: string | null };

export async function getMessageRef(communityId: string, messageId: string): Promise<MessageRef | null> {
  const sql = getDb();
  const rows = await sql<MessageRef[]>`
    select id, channel_id, sender_id from chat_messages
    where id = ${messageId} and community_id = ${communityId} and deleted_at is null`;
  return rows[0] ?? null;
}

export async function deleteMessage(communityId: string, messageId: string, byUserId: string): Promise<boolean> {
  const sql = getDb();
  const rows = await sql`
    update chat_messages set deleted_at = now(), deleted_by = ${byUserId}
    where id = ${messageId} and community_id = ${communityId} and deleted_at is null returning id`;
  return rows.length > 0;
}

export async function reportMessage(communityId: string, messageId: string, reporterId: string): Promise<void> {
  const sql = getDb();
  await sql`
    insert into chat_message_reports (community_id, message_id, reporter_id)
    values (${communityId}, ${messageId}, ${reporterId})
    on conflict (message_id, reporter_id) do nothing`;
}
