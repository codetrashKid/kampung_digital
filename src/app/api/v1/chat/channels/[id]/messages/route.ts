import { after, NextResponse, type NextRequest } from "next/server";
import { withMember } from "@/lib/api";
import {
  CHAT_THROTTLE_ERROR,
  MUTED_ERROR,
  canWriteChannel,
  clampPageSize,
  isChatStaff,
  isMuted,
  isRateLimited,
  parseMessageBody,
  parseSeq,
} from "@/lib/chat";
import { countRecentMessages, getChannelAccess, getMutedUntil, insertMessage, listMessages } from "@/lib/chat-queries";
import { notifyChatMessage } from "@/lib/push-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 10_000;

/**
 * GET /api/v1/chat/channels/{id}/messages?after=&before=&limit=
 * `after` (seq terakhir yang sudah dimiliki klien) dipakai untuk polling; `before` untuk memuat yang lebih lama.
 */
export const GET = withMember(async ({ community, user, role }, req: NextRequest, { id }) => {
  if (!isUuid(id)) return NextResponse.json({ error: "Kanal tidak ditemukan" }, { status: 404 });
  const channel = await getChannelAccess(community.id, user.id, id);
  if (!channel) return NextResponse.json({ error: "Kanal tidak ditemukan" }, { status: 404 });
  const p = req.nextUrl.searchParams;
  const data = await listMessages(community.id, id, {
    after: parseSeq(p.get("after")),
    before: parseSeq(p.get("before")),
    limit: clampPageSize(p.get("limit")),
  });
  const muted = isMuted(await getMutedUntil(community.id, user.id));
  return NextResponse.json({
    data,
    can_write: !muted && canWriteChannel(channel, isChatStaff(role, user.platform_role)),
    muted,
  });
});

/** POST /api/v1/chat/channels/{id}/messages {body}: kirim pesan. */
export const POST = withMember(async ({ community, user, role }, req: NextRequest, { id }) => {
  if (!isUuid(id)) return NextResponse.json({ error: "Kanal tidak ditemukan" }, { status: 404 });
  const channel = await getChannelAccess(community.id, user.id, id);
  if (!channel) return NextResponse.json({ error: "Kanal tidak ditemukan" }, { status: 404 });
  if (!canWriteChannel(channel, isChatStaff(role, user.platform_role))) {
    return NextResponse.json({ error: "Hanya pengurus yang dapat menulis di saluran ini." }, { status: 403 });
  }
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return NextResponse.json({ error: "Data terlalu besar" }, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Isi permintaan harus berupa JSON" }, { status: 400 });
  }
  const parsed = parseMessageBody(json && typeof json === "object" ? (json as Record<string, unknown>).body : null);
  if (!parsed.ok) return NextResponse.json({ error: parsed.errors[0] }, { status: 400 });
  if (isMuted(await getMutedUntil(community.id, user.id))) {
    return NextResponse.json({ error: MUTED_ERROR }, { status: 403 });
  }
  if (isRateLimited(await countRecentMessages(community.id, user.id, 60))) {
    return NextResponse.json({ error: CHAT_THROTTLE_ERROR }, { status: 429 });
  }
  const message = await insertMessage(community.id, id, user.id, parsed.value);
  // Kirim notifikasi setelah respons selesai (Vercel menunggu sampai `after` rampung); tidak pernah menggagalkan kirim pesan.
  after(() => notifyChatMessage(community.id, channel, user.id, message.sender_name));
  return NextResponse.json({ data: message }, { status: 201 });
});
