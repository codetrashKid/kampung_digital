// Verifikasi login warga (nomor HP + sandi) yang dipakai bersama oleh web (server action) dan aplikasi mobile (API).
import { writeAudit } from "./admin-queries";
import { hashPassword, verifyPassword } from "./password";
import { getCurrentCommunity } from "./queries";
import { THROTTLE, THROTTLE_ERROR, isThrottled } from "./resident";
import { countFailures, findUserByPhone, getMembership, getMyAccount, recordFailure, touchLogin } from "./resident-queries";
import { normalizePhone } from "./validation";

export type LoginResult =
  | { ok: true; userId: string }
  | { ok: false; error: string; status: 400 | 401 | 403 | 429 };

let dummyHash: string | null = null;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Memeriksa nomor HP + sandi, membatasi percobaan (per akun dan per IP), memastikan warga aktif di lingkungan ini,
 * lalu mencatat login. Pemanggil yang membuat sesi (cookie di web, token di mobile). `channel` hanya untuk catatan audit.
 */
export async function authenticateResident(
  rawPhone: unknown,
  rawPassword: unknown,
  ip: string | null,
  channel: "web" | "app",
): Promise<LoginResult> {
  const phone = typeof rawPhone === "string" ? normalizePhone(rawPhone) : null;
  const password = typeof rawPassword === "string" ? rawPassword.slice(0, 200) : "";
  const fail = { ok: false, error: "Nomor HP atau sandi salah.", status: 401 } as const;
  if (!phone || !password) return fail;

  const accountFails = await countFailures("login-akun", phone, THROTTLE.windowMinutes);
  const ipFails = ip ? await countFailures("login-ip", ip, THROTTLE.windowMinutes) : 0;
  if (isThrottled(accountFails, THROTTLE.accountMax) || isThrottled(ipFails, THROTTLE.ipMax)) {
    return { ok: false, error: THROTTLE_ERROR, status: 429 };
  }

  const user = await findUserByPhone(phone);
  // Selalu memverifikasi hash (palsu bila akun tidak ada) agar waktu respons tidak membocorkan akun.
  dummyHash ??= hashPassword("tidak-dipakai");
  const valid = verifyPassword(password, user?.password_hash ?? dummyHash) && Boolean(user?.password_hash);
  if (!user || !valid) {
    await recordFailure("login-akun", phone);
    if (ip) await recordFailure("login-ip", ip);
    await sleep(300);
    return fail;
  }

  const community = await getCurrentCommunity();
  const membership = community ? await getMembership(community.id, user.id) : null;
  if (!community || !membership) return { ok: false, error: "Akun ini belum terdaftar di lingkungan ini.", status: 403 };
  if (membership.status !== "active") {
    return { ok: false, error: "Akun Anda sedang ditangguhkan. Hubungi pengurus.", status: 403 };
  }

  await touchLogin(user.id);
  await writeAudit(community.id, user.id, "auth.login", "user", user.id, { channel });
  return { ok: true, userId: user.id };
}

/**
 * Memverifikasi sandi saat ini (ganti sandi, hapus akun) dengan pembatasan laju yang sama seperti login.
 * Dipakai bersama oleh web (server action) dan API mobile. Mengembalikan pesan kesalahan, atau null bila benar.
 */
export async function checkCurrentPassword(userId: string, phone: string, communityId: string, password: string): Promise<{ error: string; status: 403 | 429 } | null> {
  if (isThrottled(await countFailures("login-akun", phone, THROTTLE.windowMinutes), THROTTLE.accountMax)) {
    return { error: THROTTLE_ERROR, status: 429 };
  }
  const acc = await getMyAccount(communityId, userId);
  if (!acc || !verifyPassword(password, acc.password_hash)) {
    await recordFailure("login-akun", phone);
    await sleep(300);
    return { error: "Sandi saat ini salah.", status: 403 };
  }
  return null;
}
