"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

async function post(path: string, body: unknown): Promise<{ ok: boolean; data?: { id: string }; error?: string }> {
  try {
    const res = await fetch(`/api/v1/chat${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { data?: { id: string }; error?: string };
    return { ok: res.ok, data: json.data, error: json.error };
  } catch {
    return { ok: false, error: "Tidak bisa terhubung. Periksa sambungan internet Anda." };
  }
}

/** Form buat grup baru dan gabung grup dengan kode. Setelah berhasil, langsung membuka grupnya. */
export default function GroupTools() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent, path: string, body: unknown) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const r = await post(path, body);
    setBusy(false);
    if (r.ok && r.data) router.push(`/chat/${r.data.id}`);
    else setError(r.error ?? "Terjadi kesalahan. Coba lagi.");
  }

  return (
    <section className="section">
      <h2>Grup warga</h2>
      <p className="muted small">Buat grup untuk arisan, ronda, atau tetangga dekat. Anggota bergabung memakai kode dari pembuat grup.</p>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <form className="form" onSubmit={(e) => submit(e, "/groups", { name })}>
        <div className="field">
          <label htmlFor="group-name">Nama grup baru</label>
          <input id="group-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="mis. Arisan Blok C" />
        </div>
        <button type="submit" className="btn" disabled={busy || name.trim().length < 3}>Buat grup</button>
      </form>
      <form className="form" onSubmit={(e) => submit(e, "/groups/join", { code })} style={{ marginTop: 16 }}>
        <div className="field">
          <label htmlFor="group-code">Punya kode grup?</label>
          <input
            id="group-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={9}
            placeholder="ABCD-EFGH"
            autoCapitalize="characters"
            autoComplete="off"
          />
        </div>
        <button type="submit" className="btn btn-light" disabled={busy || code.replace(/[\s-]/g, "").length < 8}>Gabung</button>
      </form>
    </section>
  );
}
