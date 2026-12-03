import { NextResponse } from "next/server";
import { PUBLIC_CACHE, withCommunity } from "@/lib/api";
import { listEmergencyContacts } from "@/lib/queries";

export const dynamic = "force-dynamic";

/** GET /api/v1/emergency-contacts: nomor darurat dan penting yang aktif. */
export const GET = withCommunity(async (community) => {
  return NextResponse.json({ contacts: await listEmergencyContacts(community.id) }, { headers: PUBLIC_CACHE });
});
