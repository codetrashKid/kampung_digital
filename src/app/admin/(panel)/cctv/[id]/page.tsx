import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CameraForm from "@/components/admin/CameraForm";
import { adminGetCamera } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { mediamtxSnippet } from "@/lib/cctv";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Ubah kamera" };

type Props = { params: Promise<{ id: string }> };

export default async function EditCameraPage({ params }: Props) {
  const { community } = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const item = await adminGetCamera(community.id, id);
  if (!item) notFound();
  return (
    <>
      <div className="page-head"><h1>Ubah kamera</h1></div>
      <CameraForm item={item} />
      <section className="panel">
        <h2>Konfigurasi perangkat perekam (MediaMTX)</h2>
        <p className="muted small">
          Salin ke bagian <code>paths:</code> pada <code>mediamtx.yml</code> di perangkat, lalu ganti KODE_VERIFIKASI dan IP_KAMERA di sana.
          Salin ulang setiap kali pengaturan rekaman diubah.
        </p>
        <pre style={{ overflowX: "auto" }}>{mediamtxSnippet(item)}</pre>
      </section>
    </>
  );
}
