import { NextResponse, type NextRequest } from "next/server";
import { withMember } from "@/lib/api";
import { parseDirectoryQuery } from "@/lib/resident";
import { listDirectory } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";

const LIMIT = 100;

/**
 * GET /api/v1/directory?q=: direktori warga untuk warga yang login. Hanya nama + blok warga yang setuju tampil
 * (`show_in_directory`); nomor HP, nomor rumah, dan RT/RW tidak pernah ikut. Maksimal 100 entri.
 */
export const GET = withMember(async ({ community }, req: NextRequest) => {
  const q = parseDirectoryQuery(req.nextUrl.searchParams.get("q"));
  const entries = await listDirectory(community.id, q, LIMIT);
  return NextResponse.json({
    data: entries.map((e) => ({ user_id: e.user_id, full_name: e.full_name, address_block: e.address_block })),
    limit: LIMIT,
  });
});
