import { NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/admin-queries";
import { readJsonObject, withMember } from "@/lib/api";
import { jsonGetter, parseProfile } from "@/lib/resident";
import { getMyAccount, updateMyProfile } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";

/** Profil sendiri untuk mobile. Tidak pernah memuat hash sandi. */
async function profileOf(communityId: string, userId: string) {
  const acc = await getMyAccount(communityId, userId);
  if (!acc) return null;
  return {
    full_name: acc.full_name,
    phone: acc.phone,
    role: acc.role,
    address_block: acc.address_block,
    house_number: acc.house_number,
    rt: acc.rt,
    rw: acc.rw,
    show_in_directory: acc.show_in_directory,
  };
}

/** GET /api/v1/account: data diri warga yang login (nomor HP hanya milik sendiri). */
export const GET = withMember(async ({ community, user }) => {
  const data = await profileOf(community.id, user.id);
  if (!data) return NextResponse.json({ error: "Akun tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ data });
});

/**
 * PUT /api/v1/account {address_block, house_number, rt, rw, show_in_directory}: simpan profil.
 * Aturan validasi sama dengan form web (`parseProfile`).
 */
export const PUT = withMember(async ({ community, user }, req: NextRequest) => {
  const body = await readJsonObject(req);
  if (body instanceof NextResponse) return body;
  const parsed = parseProfile(jsonGetter(body, ["show_in_directory"]));
  if (!parsed.ok) return NextResponse.json({ error: parsed.errors[0], errors: parsed.errors }, { status: 400 });
  await updateMyProfile(community.id, user.id, parsed.value);
  await writeAudit(community.id, user.id, "resident.update", "user", user.id);
  const data = await profileOf(community.id, user.id);
  return NextResponse.json({ data });
});
