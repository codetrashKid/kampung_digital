import type { Metadata } from "next";
import Link from "next/link";
import ConfirmButton from "@/components/admin/ConfirmButton";
import StatusPill from "@/components/admin/StatusPill";
import { requireMember } from "@/lib/auth";
import { MAX_BUSINESSES_PER_RESIDENT, ownerStatusText } from "@/lib/my-business";
import { listMyBusinesses } from "@/lib/resident-queries";
import { deleteMyBusinessAction, setMyBusinessHiddenAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Usaha Saya", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ pesan?: string }> };

const MESSAGES: Record<string, string> = {
  terkirim: "Usaha dikirim. Pengurus akan memeriksanya sebelum tampil.",
  tetap: "Perubahan disimpan.",
  dihapus: "Usaha dihapus.",
};

export default async function MyBusinessesPage({ searchParams }: Props) {
  const { user, community } = await requireMember();
  const { pesan } = await searchParams;
  const items = await listMyBusinesses(community.id, user.id);

  return (
    <div className="narrow">
      <p><Link href="/akun">← Akun saya</Link></p>
      <h1>Usaha saya</h1>
      {pesan && MESSAGES[pesan] && <div className="alert alert-ok" role="status">{MESSAGES[pesan]}</div>}
      {items.length < MAX_BUSINESSES_PER_RESIDENT ? (
        <p><Link href="/akun/usaha/baru" className="btn">+ Daftarkan usaha</Link></p>
      ) : (
        <p className="muted">Anda sudah mencapai batas {MAX_BUSINESSES_PER_RESIDENT} usaha.</p>
      )}
      {items.length === 0 && <p className="empty">Belum ada usaha yang Anda daftarkan.</p>}
      <div className="stack">
        {items.map((b) => (
          <section key={b.id} className="panel">
            <h2>{b.name} <StatusPill status={b.status} /></h2>
            <p className="muted small">{b.category_name}</p>
            <p>{ownerStatusText(b.status, b.owner_hidden)}</p>
            {b.status === "rejected" && b.rejection_reason && <div className="alert alert-error">Alasan: {b.rejection_reason}</div>}
            <div className="row-actions">
              <Link href={`/akun/usaha/${b.id}`} className="btn btn-sm">Ubah</Link>
              {b.status === "active" && (
                <form action={setMyBusinessHiddenAction.bind(null, b.id, !b.owner_hidden)}>
                  <button type="submit" className="btn btn-light btn-sm">{b.owner_hidden ? "Tampilkan lagi" : "Sembunyikan"}</button>
                </form>
              )}
              <form action={deleteMyBusinessAction.bind(null, b.id)}>
                <ConfirmButton message={`Hapus usaha “${b.name}”?`}>Hapus</ConfirmButton>
              </form>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
