import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ActionForm from "@/components/admin/ActionForm";
import { TextArea } from "@/components/admin/Fields";
import StatusPill from "@/components/admin/StatusPill";
import { adminGetBusinessReview } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/validation";
import { approveBusinessAction, rejectBusinessAction } from "../../../../actions";

export const metadata: Metadata = { title: "Tinjau usaha" };

type Props = { params: Promise<{ id: string }> };

export default async function ReviewBusinessPage({ params }: Props) {
  const { community } = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const b = await adminGetBusinessReview(community.id, id);
  if (!b) notFound();

  return (
    <>
      <div className="page-head">
        <h1>Tinjau usaha</h1>
        <Link href="/admin/usaha?status=pending" className="btn btn-light">Kembali</Link>
      </div>
      <section className="panel">
        <h2>{b.name} <StatusPill status={b.status} /></h2>
        <p className="muted small">{b.category_name} · diajukan oleh {b.owner_name}</p>
        <p style={{ whiteSpace: "pre-wrap" }}>{b.description}</p>
        <p><strong>Alamat:</strong> {b.address ?? "tidak diisi"}</p>
        <p><strong>WhatsApp (akan tampil untuk umum):</strong> {b.phone_wa ?? "tidak diisi"}</p>
        {b.rejection_reason && <p><strong>Alasan ditolak:</strong> {b.rejection_reason}</p>}
      </section>

      {b.status === "pending" ? (
        <>
          <section className="section">
            <h2>Setujui</h2>
            <ActionForm action={approveBusinessAction.bind(null, b.id, b.version)} cancelHref="/admin/usaha?status=pending" submitLabel="Setujui dan tayangkan">
              <p className="muted small">Pastikan isinya wajar dan nomor WhatsApp milik pemilik usaha.</p>
            </ActionForm>
          </section>
          <section className="section">
            <h2>Tolak</h2>
            <ActionForm action={rejectBusinessAction.bind(null, b.id, b.version)} cancelHref="/admin/usaha?status=pending" submitLabel="Tolak usaha">
              <TextArea name="reason" label="Alasan penolakan" required maxLength={300} hint="Dibaca pemilik usaha." />
            </ActionForm>
          </section>
        </>
      ) : (
        <p className="muted">Usaha ini tidak sedang menunggu persetujuan.</p>
      )}
    </>
  );
}
