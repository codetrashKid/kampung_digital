"use client";

import { useActionState } from "react";
import { revealPrivateDataAction } from "@/app/(public)/akun/data-privat/actions";
import { TextField } from "@/components/admin/Fields";

/** Menampilkan nomor lengkap setelah sandi dikonfirmasi. Nilainya hanya ada di memori halaman ini. */
export default function PrivateDataReveal() {
  const [state, formAction, pending] = useActionState(revealPrivateDataAction, null);

  if (state && "data" in state) {
    return (
      <div className="alert alert-ok" role="status">
        <p>NIK: <strong>{state.data.nik ?? "belum diisi"}</strong></p>
        <p>Nomor KK: <strong>{state.data.kk ?? "belum diisi"}</strong></p>
        <button type="button" className="btn btn-light btn-sm" onClick={() => window.location.reload()}>Sembunyikan</button>
      </div>
    );
  }

  return (
    <form action={formAction} className="form">
      {state && <div className="alert alert-error" role="alert">{state.error}</div>}
      <div className="field">
        <label htmlFor="reveal_password">Sandi</label>
        <input id="reveal_password" name="confirm_password" type="password" required autoComplete="current-password" maxLength={200} />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-light" disabled={pending}>{pending ? "Memeriksa…" : "Tampilkan nomor lengkap"}</button>
      </div>
    </form>
  );
}
