"use client";

import { useActionState } from "react";
import type { ResetPasswordState } from "@/app/admin/actions";

type Props = { action: (prev: ResetPasswordState) => Promise<ResetPasswordState> };

/** Tombol atur ulang sandi; sandi sementara hanya ditampilkan sekali setelah berhasil. */
export default function ResetPasswordForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="form">
      {state && "error" in state && <div className="alert alert-error" role="alert">{state.error}</div>}
      {state && "password" in state && (
        <div className="alert alert-ok" role="status">
          <p>Sandi sementara (catat sekarang, tidak akan ditampilkan lagi):</p>
          <p style={{ fontSize: "1.5rem", fontWeight: 700, letterSpacing: "0.1em", userSelect: "all" }}>{state.password}</p>
        </div>
      )}
      <button
        type="submit"
        className="btn btn-light btn-sm"
        disabled={pending}
        onClick={(e) => {
          if (!window.confirm("Atur ulang sandi warga ini? Sandi lama tidak berlaku lagi, dan data privat warga (NIK/KK) dihapus.")) e.preventDefault();
        }}
      >
        {pending ? "Memproses…" : "Atur ulang sandi"}
      </button>
    </form>
  );
}
