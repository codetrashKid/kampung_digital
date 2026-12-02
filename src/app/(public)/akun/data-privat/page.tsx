import type { Metadata } from "next";
import Link from "next/link";
import ActionForm from "@/components/admin/ActionForm";
import { CheckboxField, TextField } from "@/components/admin/Fields";
import PrivateDataReveal from "@/components/PrivateDataReveal";
import { requireMember } from "@/lib/auth";
import { decryptPrivateData, maskNumber, privateDataKey } from "@/lib/private-data";
import { getPrivateDataEnc } from "@/lib/private-data-queries";
import { deletePrivateDataAction, savePrivateDataAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Data Privat", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ pesan?: string }> };

export default async function PrivateDataPage({ searchParams }: Props) {
  const { user, community } = await requireMember();
  const { pesan } = await searchParams;
  const key = privateDataKey();

  if (!key) {
    return (
      <div className="narrow">
        <h1>Data privat</h1>
        <p className="muted">Fitur ini belum diaktifkan oleh pengelola.</p>
        <p><Link href="/akun">Kembali ke Akun saya</Link></p>
      </div>
    );
  }

  const enc = await getPrivateDataEnc(community.id, user.id);
  const data = enc ? decryptPrivateData(enc, community.id, user.id, key) : null;

  return (
    <div className="narrow">
      <p><Link href="/akun">Kembali ke Akun saya</Link></p>
      <h1>Data privat</h1>
      <p className="muted">
        Opsional. NIK dan nomor KK disimpan terenkripsi dan tidak ditampilkan kepada pengurus maupun warga lain. Pengelola teknis
        sistem yang memegang database dan kunci enkripsi secara teknis tetap dapat membukanya.
      </p>
      <p className="muted small">Bila pengurus mengatur ulang sandi Anda, data ini dihapus dan perlu diisi kembali.</p>

      {pesan === "tersimpan" && <div className="alert alert-ok" role="status">Data privat disimpan.</div>}
      {pesan === "dihapus" && <div className="alert alert-ok" role="status">Data privat dihapus.</div>}
      {enc && !data && <div className="alert alert-error" role="alert">Data tersimpan tidak bisa dibuka. Hapus, lalu isi kembali.</div>}

      {data && (
        <section className="section">
          <h2>Data tersimpan</h2>
          <p>NIK: <strong>{maskNumber(data.nik) ?? "belum diisi"}</strong></p>
          <p>Nomor KK: <strong>{maskNumber(data.kk) ?? "belum diisi"}</strong></p>
          <PrivateDataReveal />
        </section>
      )}

      <section className="section">
        <h2>{enc ? "Ubah data" : "Isi data"}</h2>
        <ActionForm action={savePrivateDataAction} cancelHref="/akun" submitLabel="Simpan data privat">
          <TextField name="nik" label="NIK" inputMode="numeric" maxLength={25} autoComplete="off" hint={enc ? "Kosongkan bila tidak diubah." : "16 angka."} />
          <TextField name="kk" label="Nomor Kartu Keluarga" inputMode="numeric" maxLength={25} autoComplete="off" hint={enc ? "Kosongkan bila tidak diubah." : "16 angka."} />
          <TextField name="confirm_password" label="Sandi" type="password" required autoComplete="current-password" maxLength={200} />
          <CheckboxField name="consent" label="Saya setuju NIK dan nomor KK saya disimpan" />
        </ActionForm>
      </section>

      {enc && (
        <section className="section">
          <h2>Hapus data privat</h2>
          <p className="muted small">NIK dan nomor KK dihapus permanen.</p>
          <ActionForm action={deletePrivateDataAction} cancelHref="/akun" submitLabel="Hapus NIK dan nomor KK">
            <div className="field">
              <label htmlFor="delete_password">Sandi untuk konfirmasi *</label>
              <input id="delete_password" name="confirm_password" type="password" required autoComplete="current-password" maxLength={200} />
            </div>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
