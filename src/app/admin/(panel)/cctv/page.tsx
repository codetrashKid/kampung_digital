import type { Metadata } from "next";
import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { adminListCameras } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { retentionLabel } from "@/lib/cctv";
import { deleteCameraAction } from "../../actions";

export const metadata: Metadata = { title: "CCTV" };

type Props = { searchParams: Promise<{ pesan?: string }> };

export default async function AdminCctvPage({ searchParams }: Props) {
  const { community } = await requireAdmin();
  const { pesan } = await searchParams;
  const items = await adminListCameras(community.id);

  return (
    <>
      <div className="page-head">
        <h1>CCTV</h1>
        <Link href="/admin/cctv/baru" className="btn">+ Tambah kamera</Link>
      </div>
      <p className="muted small">
        Hanya pengurus yang melihat halaman ini. Video disiarkan dan direkam oleh perangkat di lokasi, bukan oleh situs ini.
        Pengaturan rekam belum diterapkan otomatis: buka <strong>Ubah</strong> lalu salin konfigurasinya ke perangkat.
      </p>
      {pesan && <div className="alert alert-ok" role="status">{pesan === "dihapus" ? "Kamera dihapus." : "Perubahan disimpan."}</div>}

      {items.length === 0 ? (
        <p className="empty">Belum ada kamera.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Kamera</th><th>Rekaman</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong><div className="muted small">{c.location_text}</div></td>
                  <td className="small">{retentionLabel(c.record_enabled, c.retention_days)}</td>
                  <td className="small">{c.is_active ? "Aktif" : "Nonaktif"}</td>
                  <td>
                    <div className="row-actions">
                      {c.is_active && c.view_url && (
                        <a href={`/admin/cctv/${c.id}/tonton`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">Tonton</a>
                      )}
                      <Link href={`/admin/cctv/${c.id}`} className="btn btn-light btn-sm">Ubah</Link>
                      <form action={deleteCameraAction.bind(null, c.id)}>
                        <ConfirmButton message={`Hapus kamera “${c.name}” dari daftar? Rekaman di perangkat tidak ikut terhapus.`}>Hapus</ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
