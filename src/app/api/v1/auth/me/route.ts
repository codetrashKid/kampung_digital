import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";

export const dynamic = "force-dynamic";

/** GET /api/v1/auth/me: profil singkat warga yang sedang login (juga untuk memeriksa token masih berlaku). */
export const GET = withMember(async ({ user, community, role }) =>
  NextResponse.json({ user: { id: user.id, full_name: user.full_name, role }, community: { name: community.name } }),
);
