import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/admin-queries";
import { readJsonObject, withMember } from "@/lib/api";
import { hashPassword } from "@/lib/password";
import { jsonGetter, parsePasswordChange } from "@/lib/resident";
import { checkCurrentPassword } from "@/lib/resident-auth";
import { setPasswordHash } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/account/password {current_password, new_password, new_password_confirm}: ganti sandi.
 * Sandi saat ini diperiksa dengan pembatasan laju yang sama seperti login (429 bila terlalu banyak salah).
 * Token sesi yang sedang dipakai tetap berlaku (token stateless).
 */
export const POST = withMember(async ({ community, user }, req: NextRequest) => {
  const body = await readJsonObject(req, 2_000);
  if (body instanceof NextResponse) return body;
  const parsed = parsePasswordChange(jsonGetter(body));
  if (!parsed.ok) return NextResponse.json({ error: parsed.errors[0], errors: parsed.errors }, { status: 400 });
  const problem = await checkCurrentPassword(user.id, user.phone, community.id, parsed.value.current);
  if (problem) return NextResponse.json({ error: problem.error }, { status: problem.status });
  await setPasswordHash(user.id, hashPassword(parsed.value.next));
  await writeAudit(community.id, user.id, "resident.password", "user", user.id);
  return NextResponse.json({ ok: true });
});
