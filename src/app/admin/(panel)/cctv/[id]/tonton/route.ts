import { notFound, redirect } from "next/navigation";
import { adminGetCamera, writeAudit } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Mencatat siapa yang membuka siaran, lalu mengalihkan ke alamat tonton kamera. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, community } = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const camera = await adminGetCamera(community.id, id);
  if (!camera?.is_active || !camera.view_url) notFound();
  await writeAudit(community.id, user.id, "cctv.view", "cctv_camera", id);
  redirect(camera.view_url);
}
