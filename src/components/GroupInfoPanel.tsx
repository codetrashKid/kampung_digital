"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import CopyButton from "@/components/admin/CopyButton";

type Member = { user_id: string; name: string; is_owner: boolean };
type Props = { channelId: string; me: string; members: Member[]; isOwner: boolean; joinCode: string | null };

/** Anggota grup, kode gabung (pemilik), keluarkan anggota, dan keluar dari grup. */
export default function GroupInfoPanel({ channelId, me, members, isOwner, joinCode }: Props) {
  const router = useRouter();
  const [list, setList] = useState(members);
  const [code, setCode] = useState(joinCode);
  const [error, setError] = useState<string | null>(null);
  const base = `/api/v1/chat/channels/${channelId}`;

  async function call(url: string, method: "POST" | "DELETE"): Promise<Response | null> {
    setError(null);
    try {
      const res = await fetch(url, { method });
      if (!res.ok) setError(((await res.json()) as { error?: string }).error ?? "Terjadi kesalahan. Coba lagi.");
      return res;
    } catch {
      setError("Tidak bisa terhubung. Periksa sambungan internet Anda.");
      return null;
    }
  }

  async function leave() {
    if (!window.confirm("Keluar dari grup ini?")) return;
    const res = await call(`${base}/leave`, "POST");
    if (res?.ok) router.push("/chat");
  }

  async function kick(m: Member) {
    if (!window.confirm(`Keluarkan ${m.name} dari grup?`)) return;
    const res = await call(`${base}/members/${m.user_id}`, "DELETE");
    if (res?.ok) setList((prev) => prev.filter((x) => x.user_id !== m.user_id));
  }

  async function renew() {
    if (!window.confirm("Buat kode baru? Kode lama tidak berlaku lagi.")) return;
    const res = await call(`${base}/join-code`, "POST");
    if (res?.ok) setCode(((await res.json()) as { data: { join_code: string } }).data.join_code);
  }

  const pretty = code ? `${code.slice(0, 4)}-${code.slice(4)}` : null;

  return (
    <div className="narrow-stack">
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {isOwner && pretty && (
        <section className="section">
          <h2>Kode gabung</h2>
          <p className="muted small">Bagikan kode ini ke warga yang boleh bergabung (mis. lewat WhatsApp). Siapa pun yang memegang kode dapat masuk.</p>
          <p style={{ fontSize: "1.6rem", fontWeight: 800, letterSpacing: "0.12em" }}>{pretty}</p>
          <div className="row-actions">
            <CopyButton text={pretty} label="Salin kode" />
            <button type="button" className="btn btn-light btn-sm" onClick={renew}>Buat kode baru</button>
          </div>
        </section>
      )}
      <section className="section">
        <h2>Anggota ({list.length})</h2>
        <ul className="chat-list">
          {list.map((m) => (
            <li key={m.user_id} className="chat-item">
              <span className="chat-item-main">
                <strong>{m.user_id === me ? `${m.name} (saya)` : m.name}</strong>
                {m.is_owner && <small>Pemilik grup</small>}
              </span>
              {isOwner && m.user_id !== me && (
                <button type="button" className="btn btn-light btn-sm" onClick={() => kick(m)}>Keluarkan</button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <p><button type="button" className="btn btn-light" onClick={leave}>Keluar dari grup</button></p>
    </div>
  );
}
