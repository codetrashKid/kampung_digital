import type { Metadata } from "next";
import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { adminListContacts } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { categoryLabel } from "@/lib/emergency";
import { deleteContactAction } from "../../actions";

export const metadata: Metadata = { title: "Nomor darurat" };

type Props = { searchParams: Promise<{ pesan?: string }> };

export default async function AdminContactsPage({ searchParams }: Props) {
  const { community } = await requireAdmin();
  const { pesan } = await searchParams;
  const items = await adminListContacts(community.id);

  return (
    <>
      <div className="page-head">
        <h1>Nomor darurat dan penting</h1>
        <Link href="/admin/darurat/baru" className="btn">+ Tambah nomor</Link>
      </div>
      <p className="muted small">Nomor yang aktif tampil untuk umum di halaman <strong>/darurat</strong>. Periksa ulang setiap nomor dengan meneleponnya.</p>
      {pesan && <div className="alert alert-ok" role="status">{pesan === "dihapus" ? "Nomor dihapus." : "Perubahan disimpan."}</div>}

      {items.length === 0 ? (
        <p className="empty">Belum ada nomor.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Kontak</th><th>Nomor</th><th>Kategori</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong><div className="muted small">{c.note}</div></td>
                  <td className="small">{c.phone}</td>
                  <td className="small">{categoryLabel(c.category)}</td>
                  <td className="small">{c.is_active ? "Tampil" : "Disembunyikan"}</td>
                  <td>
                    <div className="row-actions">
                      <Link href={`/admin/darurat/${c.id}`} className="btn btn-light btn-sm">Ubah</Link>
                      <form action={deleteContactAction.bind(null, c.id)}>
                        <ConfirmButton message={`Hapus nomor “${c.name}”?`}>Hapus</ConfirmButton>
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
