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

export type ChannelAccess = { id: string; kind: "saluran" | "grup"; slug: string | null; name: string; staff_only_write: boolean };

/** Kanal bila warga berhak mengaksesnya (saluran: semua warga aktif; grup: hanya anggota), selain itu null. */
export async function getChannelAccess(communityId: string, userId: string, channelId: string): Promise<ChannelAccess | null> {
  const sql = getDb();
  const rows = await sql<ChannelAccess[]>`
    select c.id, c.kind, c.slug, c.name, c.staff_only_write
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

// ---------- Moderasi ----------

/** Batas bisu aktif warga (null bila tidak dibisukan atau sudah lewat). */
export async function getMutedUntil(communityId: string, userId: string): Promise<Date | null> {
  const sql = getDb();
  const rows = await sql<{ muted_until: Date }[]>`
    select muted_until from chat_mutes
    where community_id = ${communityId} and user_id = ${userId} and muted_until > now()`;
  return rows[0]?.muted_until ?? null;
}

export async function muteUser(communityId: string, userId: string, days: number, byUserId: string): Promise<void> {
  const sql = getDb();
  await sql`
    insert into chat_mutes (community_id, user_id, muted_until, muted_by)
    values (${communityId}, ${userId}, now() + make_interval(days => ${days}), ${byUserId})
    on conflict (community_id, user_id)
    do update set muted_until = excluded.muted_until, muted_by = excluded.muted_by, created_at = now()`;
}

export async function unmuteUser(communityId: string, userId: string): Promise<void> {
  const sql = getDb();
  await sql`delete from chat_mutes where community_id = ${communityId} and user_id = ${userId}`;
}

export type ReportedMessage = {
  message_id: string;
  body: string;
  created_at: Date;
  deleted: boolean;
  sender_id: string | null;
  sender_name: string;
  channel_name: string;
  channel_kind: "saluran" | "grup";
  report_count: number;
  last_reported_at: Date;
  muted_until: Date | null;
};

/**
 * Pesan yang dilaporkan warga. Hanya teks pesan yang dilaporkan yang tampil (bukan isi percakapan di sekitarnya),
 * sehingga pengurus tidak membaca grup privat; pelapor tidak ditampilkan.
 */
export async function adminListReportedMessages(communityId: string, resolved: boolean): Promise<ReportedMessage[]> {
  const sql = getDb();
  return sql<ReportedMessage[]>`
    select m.id as message_id, m.body, m.created_at, (m.deleted_at is not null) as deleted,
           m.sender_id, coalesce(nullif(u.full_name, ''), 'Warga') as sender_name,
           c.name as channel_name, c.kind as channel_kind,
           count(r.id)::int as report_count, max(r.created_at) as last_reported_at,
           (select mu.muted_until from chat_mutes mu
            where mu.community_id = m.community_id and mu.user_id = m.sender_id and mu.muted_until > now()) as muted_until
    from chat_message_reports r
    join chat_messages m on m.id = r.message_id and m.community_id = r.community_id
    join chat_channels c on c.id = m.channel_id
    left join users u on u.id = m.sender_id
    where r.community_id = ${communityId} and (r.resolved_at is not null) = ${resolved}
    group by m.id, m.body, m.created_at, m.deleted_at, m.sender_id, m.community_id, u.full_name, c.name, c.kind
    order by max(r.created_at) desc
    limit 100`;
}

export async function adminCountOpenReportedMessages(communityId: string): Promise<number> {
  const sql = getDb();
  const [row] = await sql<{ n: number }[]>`
    select count(distinct message_id)::int as n from chat_message_reports
    where community_id = ${communityId} and resolved_at is null`;
  return row.n;
}

/** Tandai semua laporan atas satu pesan sebagai selesai ditinjau. */
export async function resolveMessageReports(communityId: string, messageId: string, byUserId: string): Promise<void> {
  const sql = getDb();
  await sql`
    update chat_message_reports set resolved_at = now(), resolved_by = ${byUserId}
    where community_id = ${communityId} and message_id = ${messageId} and resolved_at is null`;
}

/** Pengirim sebuah pesan di lingkungan ini (untuk membisukan dari antrean laporan). */
export async function getMessageSender(communityId: string, messageId: string): Promise<string | null> {
  const sql = getDb();
  const rows = await sql<{ sender_id: string | null }[]>`
    select sender_id from chat_messages where id = ${messageId} and community_id = ${communityId}`;
  return rows[0]?.sender_id ?? null;
}

// ---------- Grup ----------

export type GroupMember= { user_id: string; name: string; is_owner: boolean };
export type GroupInfo = { id: string; name: string; owner_id: string | null; join_code: string | null; members: GroupMember[] };

export async function countOwnedGroups(communityId: string, userId: string): Promise<number> {
  const sql = getDb();
  const [row] = await sql<{ n: number }[]>`
    select count(*)::int as n from chat_channels
    where community_id = ${communityId} and kind = 'grup' and created_by = ${userId} and deleted_at is null`;
  return row.n;
}

/** Membuat grup; pembuat otomatis menjadi anggota dan pemilik. Kode gabung dibuat acak. */
export async function createGroup(communityId: string, userId: string, name: string, joinCode: string): Promise<{ id: string; name: string; join_code: string }> {
  const sql = getDb();
  return sql.begin(async (tx) => {
    const [g] = await tx<{ id: string; name: string; join_code: string }[]>`
      insert into chat_channels (community_id, kind, name, created_by, join_code)
      values (${communityId}, 'grup', ${name}, ${userId}, ${joinCode})
      returning id, name, join_code`;
    await tx`insert into chat_members (channel_id, user_id, community_id) values (${g.id}, ${userId}, ${communityId})`;
    return g;
  });
}

/** Gabung ke grup lewat kode. Hasil: grup, atau "penuh", atau null bila kode tidak cocok. */
export async function joinGroupByCode(
  communityId: string,
  userId: string,
  code: string,
  maxMembers: number,
): Promise<{ id: string; name: string } | "penuh" | null> {
  const sql = getDb();
  const [g] = await sql<{ id: string; name: string }[]>`
    select id, name from chat_channels
    where community_id = ${communityId} and kind = 'grup' and join_code = ${code} and deleted_at is null`;
  if (!g) return null;
  const [already] = await sql`select 1 from chat_members where channel_id = ${g.id} and user_id = ${userId}`;
  if (already) return g;
  const rows = await sql`
    insert into chat_members (channel_id, user_id, community_id)
    select ${g.id}, ${userId}, ${communityId}
    where (select count(*) from chat_members where channel_id = ${g.id}) < ${maxMembers}
    on conflict do nothing returning user_id`;
  return rows.length ? g : "penuh";
}

/** Info grup dan anggotanya; null bila bukan grup di lingkungan ini. Pemanggil wajib sudah memeriksa akses. */
export async function getGroupInfo(communityId: string, channelId: string): Promise<GroupInfo | null> {
  const sql = getDb();
  const [g] = await sql<{ id: string; name: string; created_by: string | null; join_code: string | null }[]>`
    select id, name, created_by, join_code from chat_channels
    where id = ${channelId} and community_id = ${communityId} and kind = 'grup' and deleted_at is null`;
  if (!g) return null;
  const members = await sql<{ user_id: string; name: string }[]>`
    select cm.user_id, coalesce(nullif(u.full_name, ''), 'Warga') as name
    from chat_members cm join users u on u.id = cm.user_id
    where cm.channel_id = ${channelId} and cm.community_id = ${communityId}
    order by cm.joined_at`;
  return {
    id: g.id,
    name: g.name,
    owner_id: g.created_by,
    join_code: g.join_code,
    members: members.map((m) => ({ ...m, is_owner: m.user_id === g.created_by })),
  };
}

/**
 * Keluar dari grup (atau dikeluarkan). Bila pemilik keluar, kepemilikan pindah ke anggota terlama;
 * bila tidak ada anggota tersisa, grup dihapus (soft delete) dan kodenya tidak berlaku lagi.
 */
export async function removeGroupMember(communityId: string, channelId: string, userId: string): Promise<boolean> {
  const sql = getDb();
  return sql.begin(async (tx) => {
    const removed = await tx`
      delete from chat_members cm using chat_channels c
      where cm.channel_id = ${channelId} and cm.user_id = ${userId} and c.id = cm.channel_id
        and c.community_id = ${communityId} and c.kind = 'grup' returning cm.user_id`;
    if (!removed.length) return false;
    const [next] = await tx<{ user_id: string }[]>`
      select user_id from chat_members where channel_id = ${channelId} order by joined_at limit 1`;
    if (!next) {
      await tx`update chat_channels set deleted_at = now(), join_code = null where id = ${channelId} and community_id = ${communityId}`;
    } else {
      await tx`
        update chat_channels set created_by = ${next.user_id}
        where id = ${channelId} and community_id = ${communityId} and created_by = ${userId}`;
    }
    return true;
  });
}

export async function setGroupJoinCode(communityId: string, channelId: string, code: string): Promise<boolean> {
  const sql = getDb();
  const rows = await sql`
    update chat_channels set join_code = ${code}
    where id = ${channelId} and community_id = ${communityId} and kind = 'grup' and deleted_at is null returning id`;
  return rows.length > 0;
}
