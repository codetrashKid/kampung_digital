import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { adminGetCamera, writeAudit } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { canEmbed } from "@/lib/cctv";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Tonton kamera" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Mencatat siapa yang membuka siaran, lalu menanam pemutarnya. Video langsung dari perangkat perekam ke browser. */
export default async function WatchCameraPage({ params }: Props) {
  const { user, community } = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const camera = await adminGetCamera(community.id, id);
  if (!camera?.is_active || !camera.view_url) notFound();
  await writeAudit(community.id, user.id, "cctv.view", "cctv_camera", id);
  // Alamat http tidak bisa ditanam di halaman https, jadi dibuka langsung seperti biasa.
  if (!canEmbed(camera.view_url)) redirect(camera.view_url);

  return (
    <>
      <div className="page-head">
        <h1>{camera.name}</h1>
        <Link href="/admin/cctv" className="btn btn-light">Kembali</Link>
      </div>
      {camera.location_text && <p className="muted">{camera.location_text}</p>}
      <iframe
        src={camera.view_url}
        title={`Siaran langsung ${camera.name}`}
        allow="autoplay; fullscreen; local-network-access"
        allowFullScreen
        referrerPolicy="no-referrer"
        style={{ display: "block", width: "100%", aspectRatio: "16 / 9", border: 0, background: "#000" }}
      />
      <p className="muted small">
        Perangkat ini harus tersambung ke jaringan perekam (mis. Tailscale aktif). Bila video tidak muncul atau kotak masuk tidak tampil, buka di tab baru.
      </p>
      <p>
        <a href={camera.view_url} target="_blank" rel="noopener noreferrer" className="btn">Buka di tab baru</a>
      </p>
    </>
  );
}
