// Query token perangkat dan pengiriman notifikasi. Semua query memfilter community_id.
import { getDb } from "./db";
import { isPushConfigured, sendPush, type PushMessage } from "./push";

/** Token valid FCM: 20-4096 karakter tanpa spasi (bentuk pastinya ditentukan Google; kita hanya membatasi). */
export function parseDeviceToken(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length >= 20 && t.length <= 4096 && !/\s/.test(t) ? t : null;
}

export function parsePlatform(v: unknown): "android" | "ios" | null {
  return v === "android" || v === "ios" ? v : null;
}

/** Simpan/pindahkan token ke akun ini (perangkat yang sama bisa dipakai akun berbeda bergantian). */
export async function saveDeviceToken(communityId: string, userId: string, token: string, platform: "android" | "ios"): Promise<void> {
  const sql = getDb();
  await sql`
    insert into device_tokens (community_id, user_id, token, platform)
    values (${communityId}, ${userId}, ${token}, ${platform})
    on conflict (token) do update
      set community_id = excluded.community_id, user_id = excluded.user_id, platform = excluded.platform`;
}

/** Hapus token milik akun ini (saat keluar). */
export async function removeDeviceToken(communityId: string, userId: string, token: string): Promise<void> {
  const sql = getDb();
  await sql`delete from device_tokens where community_id = ${communityId} and user_id = ${userId} and token = ${token}`;
}

async function removeTokens(tokens: string[]): Promise<void> {
  if (tokens.length === 0) return;
  const sql = getDb();
  await sql`delete from device_tokens where token in ${sql(tokens)}`;
}

/** Token semua warga aktif lingkungan ini. */
async function tokensForCommunity(communityId: string): Promise<string[]> {
  const sql = getDb();
  const rows = await sql<{ token: string }[]>`
    select d.token from device_tokens d
    join community_members m on m.community_id = d.community_id and m.user_id = d.user_id
    where d.community_id = ${communityId} and m.status = 'active'`;
  return rows.map((r) => r.token);
}

/** Token anggota grup (kecuali pengirim). Hanya untuk kanal ber-kind 'grup'. */
async function tokensForGroup(communityId: string, channelId: string, exceptUserId: string): Promise<string[]> {
  const sql = getDb();
  const rows = await sql<{ token: string }[]>`
    select d.token from device_tokens d
    join chat_members cm on cm.user_id = d.user_id and cm.community_id = d.community_id
    join community_members m on m.community_id = d.community_id and m.user_id = d.user_id
    where cm.channel_id = ${channelId} and d.community_id = ${communityId}
      and m.status = 'active' and d.user_id <> ${exceptUserId}`;
  return rows.map((r) => r.token);
}

async function deliver(tokens: string[], msg: PushMessage): Promise<void> {
  const { dead } = await sendPush(tokens, msg);
  await removeTokens(dead);
}

/**
 * Kirim notifikasi pengumuman ke semua warga aktif, SEKALI saja per pengumuman: penanda `push_sent_at`
 * diklaim lebih dulu secara atomik, jadi edit atau klik ganda tidak mengirim ulang. Tidak pernah melempar.
 */
export async function notifyAnnouncement(communityId: string, announcementId: string): Promise<void> {
  if (!isPushConfigured()) return;
  try {
    const sql = getDb();
    const rows = await sql<{ title: string }[]>`
      update announcements set push_sent_at = now()
      where community_id = ${communityId} and id = ${announcementId}
        and status = 'active' and deleted_at is null and push_sent_at is null
      returning title`;
    if (rows.length === 0) return;
    await deliver(await tokensForCommunity(communityId), {
      title: "Pengumuman baru",
      body: rows[0].title,
      data: { type: "announcement", id: announcementId },
    });
  } catch (err) {
    console.error("notifyAnnouncement gagal", err instanceof Error ? err.message : err);
  }
}

/**
 * Notifikasi pesan baru. Isi pesan SENGAJA tidak dikirim (agar tidak tampil di layar kunci dan tidak lewat pihak ketiga):
 * hanya nama pengirim dan nama kanal. Grup: anggota lain. Saluran "Pengumuman RT": semua warga aktif.
 * "Obrolan Warga" tidak memicu notifikasi (terlalu ramai). Tidak pernah melempar.
 */
export async function notifyChatMessage(
  communityId: string,
  channel: { id: string; kind: "saluran" | "grup"; slug?: string | null; name: string },
  senderId: string,
  senderName: string,
): Promise<void> {
  if (!isPushConfigured()) return;
  try {
    let tokens: string[];
    if (channel.kind === "grup") tokens = await tokensForGroup(communityId, channel.id, senderId);
    else if (channel.slug === "pengumuman") tokens = (await tokensForCommunity(communityId));
    else return;
    if (tokens.length === 0) return;
    await deliver(tokens, {
      title: channel.name,
      body: `${senderName} mengirim pesan baru`,
      data: { type: "chat", channel_id: channel.id },
    });
  } catch (err) {
    console.error("notifyChatMessage gagal", err instanceof Error ? err.message : err);
  }
}
