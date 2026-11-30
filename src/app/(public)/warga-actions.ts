"use server";

import { redirect } from "next/navigation";
import { writeAudit } from "@/lib/admin-queries";
import { endSession, isAuthConfigured, requireMember, startSession } from "@/lib/auth";
import { isDbConfigured } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getCurrentCommunity } from "@/lib/queries";
import { clientIp } from "@/lib/request";
import { authenticateResident } from "@/lib/resident-auth";
import {
  INVITE_ERROR,
  THROTTLE,
  THROTTLE_ERROR,
  isThrottled,
  parsePasswordChange,
  parseProfile,
  parseRegistration,
} from "@/lib/resident";
import {
  RegisterError,
  anonymizeAccount,
  countFailures,
  getMyAccount,
  recordFailure,
  registerResident,
  setPasswordHash,
  updateMyProfile,
} from "@/lib/resident-queries";
import type { FormState } from "@/app/admin/actions";

const GENERIC_ERROR = "Terjadi kesalahan pada server. Coba lagi.";
const NOT_READY = "Layanan belum siap (database atau AUTH_SECRET belum diatur).";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRedirect(err: unknown): boolean {
  const digest = (err as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT");
}

// ---------- Pendaftaran dengan kode undangan ----------

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isDbConfigured() || !isAuthConfigured()) return { errors: [NOT_READY] };
  const parsed = parseRegistration(formData);
  if (!parsed.ok) return { errors: parsed.errors };

  try {
    const ip = await clientIp();
    if (ip && isThrottled(await countFailures("kode-ip", ip, THROTTLE.codeWindowMinutes), THROTTLE.codeMax)) {
      return { errors: [THROTTLE_ERROR] };
    }
    const community = await getCurrentCommunity();
    if (!community) return { errors: ["Lingkungan tidak ditemukan."] };

    let userId: string;
    try {
      ({ userId } = await registerResident(community.id, { ...parsed.value, passwordHash: hashPassword(parsed.value.password) }));
    } catch (err) {
      if (err instanceof RegisterError) {
        if (err.reason === "invite") {
          if (ip) await recordFailure("kode-ip", ip);
          return { errors: [INVITE_ERROR] };
        }
        return { errors: ["Nomor HP ini sudah terdaftar. Silakan masuk dengan nomor tersebut."] };
      }
      throw err;
    }
    await startSession(userId);
    await writeAudit(community.id, userId, "resident.register", "user", userId);
  } catch (err) {
    if (isRedirect(err)) throw err;
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/akun?selamat=1");
}

// ---------- Masuk dan keluar ----------

export async function residentLoginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isDbConfigured() || !isAuthConfigured()) return { errors: [NOT_READY] };
  try {
    const result = await authenticateResident(formData.get("phone"), formData.get("password"), await clientIp(), "web");
    if (!result.ok) return { errors: [result.error] };
    await startSession(result.userId);
  } catch (err) {
    if (isRedirect(err)) throw err;
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/akun");
}

export async function residentLogoutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

// ---------- Akun saya ----------

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, community } = await requireMember();
  const parsed = parseProfile(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  try {
    await updateMyProfile(community.id, user.id, parsed.value);
    await writeAudit(community.id, user.id, "resident.update", "user", user.id);
  } catch (err) {
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/akun?pesan=tersimpan");
}

/** Memverifikasi sandi saat ini dengan pembatasan laju yang sama seperti login. */
async function checkCurrentPassword(userId: string, phone: string, communityId: string, password: string): Promise<string | null> {
  if (isThrottled(await countFailures("login-akun", phone, THROTTLE.windowMinutes), THROTTLE.accountMax)) return THROTTLE_ERROR;
  const acc = await getMyAccount(communityId, userId);
  if (!acc || !verifyPassword(password, acc.password_hash)) {
    await recordFailure("login-akun", phone);
    await sleep(300);
    return "Sandi saat ini salah.";
  }
  return null;
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, community } = await requireMember();
  const parsed = parsePasswordChange(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  try {
    const problem = await checkCurrentPassword(user.id, user.phone, community.id, parsed.value.current);
    if (problem) return { errors: [problem] };
    await setPasswordHash(user.id, hashPassword(parsed.value.next));
    await writeAudit(community.id, user.id, "resident.password", "user", user.id);
  } catch (err) {
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/akun?pesan=sandi");
}

export async function deleteAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, community, role } = await requireMember();
  if (user.platform_role === "super_admin" || role === "admin_lingkungan") {
    return { errors: ["Akun admin tidak dapat dihapus sendiri. Minta admin lain mengalihkan peran Anda terlebih dahulu."] };
  }
  const password = String(formData.get("confirm_password") ?? "");
  if (!password) return { errors: ["Masukkan sandi Anda untuk mengonfirmasi."] };
  try {
    const problem = await checkCurrentPassword(user.id, user.phone, community.id, password);
    if (problem) return { errors: [problem] };
    await anonymizeAccount(user.id);
    await writeAudit(community.id, user.id, "resident.delete", "user", user.id);
    await endSession();
  } catch (err) {
    if (isRedirect(err)) throw err;
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/?akun=dihapus");
}
