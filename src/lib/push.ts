// Pengirim notifikasi push lewat Firebase Cloud Messaging (FCM HTTP v1), tanpa dependensi tambahan.
// Tanpa FCM_SERVICE_ACCOUNT_JSON, semua fungsi di sini diam-diam tidak melakukan apa-apa.
import { createSign } from "node:crypto";

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };
export type PushMessage = { title: string; body: string; data?: Record<string, string> };

/** Membaca kunci akun layanan dari env (JSON mentah, atau JSON berbentuk base64). Null bila tidak ada/rusak. */
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw || !raw.trim()) return null;
  const text = raw.trim().startsWith("{") ? raw.trim() : Buffer.from(raw.trim(), "base64").toString("utf8");
  try {
    const j = JSON.parse(text) as Partial<ServiceAccount>;
    if (!j.project_id || !j.client_email || !j.private_key) return null;
    return { project_id: j.project_id, client_email: j.client_email, private_key: j.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

export function isPushConfigured(): boolean {
  return parseServiceAccount(process.env.FCM_SERVICE_ACCOUNT_JSON) !== null;
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** JWT RS256 untuk menukar token akses Google (berlaku 1 jam). */
export function createServiceJwt(sa: ServiceAccount, nowSec: number): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(
    JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: TOKEN_URL, iat: nowSec, exp: nowSec + 3600 }),
  );
  const sig = createSign("RSA-SHA256").update(`${head}.${claim}`).sign(sa.private_key);
  return `${head}.${claim}.${b64url(sig)}`;
}

let cached: { token: string; expiresAt: number } | null = null;

async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.expiresAt - 60 > now) return cached.token;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: createServiceJwt(sa, now),
    }),
  });
  if (!res.ok) throw new Error(`FCM: gagal mendapat token akses (${res.status})`);
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error("FCM: respons token akses tanpa access_token");
  cached = { token: j.access_token, expiresAt: now + (j.expires_in ?? 3600) };
  return cached.token;
}

/** Membentuk badan permintaan FCM untuk satu perangkat. Batas panjang menjaga isi notifikasi tetap ringkas. */
export function buildFcmBody(token: string, msg: PushMessage) {
  return {
    message: {
      token,
      notification: { title: msg.title.slice(0, 100), body: msg.body.slice(0, 200) },
      data: msg.data ?? {},
      android: { priority: "HIGH" },
    },
  };
}

/** True bila FCM menandai token tidak berlaku lagi (aplikasi dihapus/token kedaluwarsa); token itu boleh dibuang. */
export function isDeadTokenResponse(status: number, body: string): boolean {
  if (status === 404) return true;
  return status === 400 && body.includes("INVALID_ARGUMENT") && body.includes("registration token");
}

const CONCURRENCY = 10;

/**
 * Kirim ke banyak token. Tidak pernah melempar: kegagalan dicatat (tanpa isi pesan/token) dan token mati dikembalikan
 * agar pemanggil menghapusnya dari database.
 */
export async function sendPush(tokens: string[], msg: PushMessage): Promise<{ sent: number; dead: string[] }> {
  const sa = parseServiceAccount(process.env.FCM_SERVICE_ACCOUNT_JSON);
  const unique = [...new Set(tokens)];
  if (!sa || unique.length === 0) return { sent: 0, dead: [] };
  let accessToken: string;
  try {
    accessToken = await getAccessToken(sa);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return { sent: 0, dead: [] };
  }
  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`;
  let sent = 0;
  const dead: string[] = [];
  let next = 0;
  async function worker() {
    while (next < unique.length) {
      const token = unique[next++];
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
          body: JSON.stringify(buildFcmBody(token, msg)),
        });
        if (res.ok) sent++;
        else if (isDeadTokenResponse(res.status, await res.text())) dead.push(token);
        else console.error(`FCM: pengiriman gagal (${res.status})`);
      } catch (err) {
        console.error("FCM: pengiriman gagal", err instanceof Error ? err.message : err);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, unique.length) }, worker));
  return { sent, dead };
}
