import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { MUTE_DAYS } from "@/lib/chat";
import { adminListReportedMessages } from "@/lib/chat-queries";
import {
  deleteReportedMessageAction,
  dismissMessageReportAction,
  muteMessageSenderAction,
  unmuteChatUserAction,
} from "../../actions";

export const metadata: Metadata = { title: "Moderasi chat" };

type Props = { searchParams: Promise<{ tampil?: string; pesan?: string }> };

const MESSAGES: Record<string, { ok: boolean; text: string }> = {
  tersimpan: { ok: true, text: "Perubahan disimpan." },
  dihapus: { ok: true, text: "Pesan dihapus dan laporan ditutup." },
  dibisukan: { ok: true, text: "Pengirim dibisukan." },
  ditolak: { ok: false, text: "Anda tidak berwenang membisukan akun ini." },
};

const when = (d: Date) =>
  new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function AdminChatModerationPage({ searchParams }: Props) {
  const { community } = await requireAdmin();
  const { tampil, pesan } = await searchParams;
  const resolved = tampil === "selesai";
  const items = await adminListReportedMessages(community.id, resolved);
  const flash = pesan ? MESSAGES[pesan] : undefined;

  return (
    <>
      <div className="page-head"><h1>Moderasi chat</h1></div>
      <p className="muted small">
        Hanya pesan yang dilaporkan warga yang tampil di sini (tanpa isi percakapan di sekitarnya dan tanpa identitas pelapor).
        Pengurus tidak membaca grup privat.
      </p>

      {flash && <div className={flash.ok ? "alert alert-ok" : "alert alert-error"} role={flash.ok ? "status" : "alert"}>{flash.text}</div>}

      <nav className="chips" aria-label="Filter laporan">
        <Link href="/admin/chat" className={!resolved ? "chip active" : "chip"}>Perlu ditinjau</Link>
        <Link href="/admin/chat?tampil=selesai" className={resolved ? "chip active" : "chip"}>Sudah ditinjau</Link>
      </nav>

      {items.length === 0 ? (
        <p className="empty">{resolved ? "Belum ada laporan yang ditinjau." : "Tidak ada pesan yang perlu ditinjau."}</p>
      ) : (
        items.map((m) => (
          <section className="panel" key={m.message_id}>
            <p className="muted small">
              {m.sender_name} · {m.channel_kind === "grup" ? "Grup" : "Saluran"} “{m.channel_name}” · {when(m.created_at)} ·{" "}
              {m.report_count} laporan
            </p>
            <blockquote style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{m.body}</blockquote>
            {m.deleted && <p className="muted small">Pesan sudah dihapus.</p>}
            {m.muted_until && (
              <div className="row-actions small" style={{ alignItems: "center" }}>
                <span>Pengirim dibisukan sampai {when(m.muted_until)}.</span>
                {m.sender_id && (
                  <form action={unmuteChatUserAction.bind(null, m.sender_id)}>
                    <button type="submit" className="btn btn-light btn-sm">Buka bisu</button>
                  </form>
                )}
              </div>
            )}
            {!resolved && (
              <div className="row-actions" style={{ alignItems: "center" }}>
                {!m.deleted && (
                  <form action={deleteReportedMessageAction.bind(null, m.message_id)}>
                    <button type="submit" className="btn btn-sm">Hapus pesan</button>
                  </form>
                )}
                <form action={dismissMessageReportAction.bind(null, m.message_id)}>
                  <button type="submit" className="btn btn-light btn-sm">Tidak melanggar</button>
                </form>
                {m.sender_id && !m.muted_until && (
                  <form action={muteMessageSenderAction.bind(null, m.message_id)} className="row-actions" style={{ alignItems: "center" }}>
                    <select name="days" defaultValue="1" aria-label="Lama bisu" className="filters-select">
                      {MUTE_DAYS.map((d) => <option key={d} value={d}>{d} hari</option>)}
                    </select>
                    <button type="submit" className="btn btn-light btn-sm">Bisukan pengirim</button>
                  </form>
                )}
              </div>
            )}
          </section>
        ))
      )}
    </>
  );
}
