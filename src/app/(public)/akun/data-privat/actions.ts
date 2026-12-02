"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/admin/actions";
import { writeAudit } from "@/lib/admin-queries";
import { requireMember, type MemberContext } from "@/lib/auth";
import { decryptPrivateData, encryptPrivateData, mergePrivateData, parsePrivateData, privateDataKey, type PrivateData } from "@/lib/private-data";
import { deletePrivateData, getPrivateDataEnc, savePrivateDataEnc } from "@/lib/private-data-queries";
import { checkCurrentPassword } from "@/lib/resident-auth";

const GENERIC_ERROR = "Terjadi kesalahan pada server. Coba lagi.";
const NOT_READY = "Fitur data privat belum diaktifkan (PRIVATE_DATA_KEY belum diatur).";
const UNREADABLE = "Data tersimpan tidak bisa dibuka. Hapus data privat, lalu isi kembali.";

/** Sesi saja tidak cukup: setiap lihat, simpan, dan hapus meminta sandi lagi. */
async function passwordProblem({ user, community }: MemberContext, formData: FormData): Promise<string | null> {
  const password = String(formData.get("confirm_password") ?? "").slice(0, 200);
  if (!password) return "Masukkan sandi Anda untuk mengonfirmasi.";
  return (await checkCurrentPassword(user.id, user.phone, community.id, password))?.error ?? null;
}

export type RevealState = { error: string } | { data: PrivateData } | null;

export async function revealPrivateDataAction(_prev: RevealState, formData: FormData): Promise<RevealState> {
  const member = await requireMember();
  const { user, community } = member;
  const key = privateDataKey();
  if (!key) return { error: NOT_READY };
  try {
    const problem = await passwordProblem(member, formData);
    if (problem) return { error: problem };
    const enc = await getPrivateDataEnc(community.id, user.id);
    if (!enc) return { error: "Belum ada data yang disimpan." };
    const data = decryptPrivateData(enc, community.id, user.id, key);
    if (!data) return { error: UNREADABLE };
    await writeAudit(community.id, user.id, "resident.private.view", "user", user.id);
    return { data };
  } catch (err) {
    console.error(err);
    return { error: GENERIC_ERROR };
  }
}

export async function savePrivateDataAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const member = await requireMember();
  const { user, community } = member;
  const key = privateDataKey();
  if (!key) return { errors: [NOT_READY] };
  const parsed = parsePrivateData(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  try {
    const problem = await passwordProblem(member, formData);
    if (problem) return { errors: [problem] };
    const enc = await getPrivateDataEnc(community.id, user.id);
    const old = enc ? decryptPrivateData(enc, community.id, user.id, key) : null;
    if (enc && !old) return { errors: [UNREADABLE] };
    const next = encryptPrivateData(mergePrivateData(old, parsed.value), community.id, user.id, key);
    await savePrivateDataEnc(community.id, user.id, next);
    await writeAudit(community.id, user.id, "resident.private.save", "user", user.id);
  } catch (err) {
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/akun/data-privat?pesan=tersimpan");
}

export async function deletePrivateDataAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const member = await requireMember();
  const { user, community } = member;
  try {
    const problem = await passwordProblem(member, formData);
    if (problem) return { errors: [problem] };
    await deletePrivateData(community.id, user.id);
    await writeAudit(community.id, user.id, "resident.private.delete", "user", user.id);
  } catch (err) {
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect("/akun/data-privat?pesan=dihapus");
}
