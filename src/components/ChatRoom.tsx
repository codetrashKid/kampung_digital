"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ChatMessageView = {
  id: string;
  seq: number;
  sender_id: string | null;
  sender_name: string;
  body: string;
  created_at: string;
};

type Props = {
  channelId: string;
  initial: ChatMessageView[];
  me: string;
  staff: boolean;
  canWrite: boolean;
  muted?: boolean;
};

const POLL_MS = 4000;
const api = (path: string) => `/api/v1/chat${path}`;

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Ruang obrolan: pesan baru diambil berkala (polling) selama tab terlihat. */
export default function ChatRoom({ channelId, initial, me, staff, canWrite, muted = false }: Props) {
  const [messages, setMessages] = useState<ChatMessageView[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const lastSeq = useRef(initial.at(-1)?.seq ?? 0);
  const endRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const append = useCallback((incoming: ChatMessageView[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const known = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !known.has(m.id));
      return fresh.length ? [...prev, ...fresh].sort((a, b) => a.seq - b.seq) : prev;
    });
    lastSeq.current = Math.max(lastSeq.current, ...incoming.map((m) => m.seq));
  }, []);

  const markRead = useCallback(() => {
    void fetch(api(`/channels/${channelId}/read`), { method: "POST" }).catch(() => {});
  }, [channelId]);

  useEffect(() => {
    markRead();
  }, [markRead]);

  // Polling: hanya saat tab terlihat; kegagalan jaringan diabaikan dan dicoba lagi pada putaran berikut.
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(api(`/channels/${channelId}/messages?after=${lastSeq.current}`), { cache: "no-store" });
        if (res.status === 401) {
          window.location.href = "/masuk";
          return;
        }
        if (!res.ok || stopped) return;
        const json = (await res.json()) as { data: ChatMessageView[] };
        if (json.data.length) {
          append(json.data);
          markRead();
        }
      } catch {
        /* coba lagi pada putaran berikut */
      }
    };
    const id = setInterval(tick, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [channelId, append, markRead]);

  useEffect(() => {
    if (stickToBottom.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(api(`/channels/${channelId}/messages`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = (await res.json()) as { data?: ChatMessageView; error?: string };
      if (!res.ok || !json.data) {
        setError(json.error ?? "Pesan gagal dikirim. Coba lagi.");
      } else {
        setText("");
        stickToBottom.current = true;
        append([json.data]);
      }
    } catch {
      setError("Tidak bisa terhubung. Periksa sambungan internet Anda.");
    } finally {
      setSending(false);
    }
  }

  async function remove(m: ChatMessageView) {
    if (!window.confirm("Hapus pesan ini?")) return;
    const res = await fetch(api(`/messages/${m.id}`), { method: "DELETE" });
    if (res.ok) setMessages((prev) => prev.filter((x) => x.id !== m.id));
    else setError("Pesan gagal dihapus.");
  }

  async function report(m: ChatMessageView) {
    if (!window.confirm("Laporkan pesan ini ke pengurus?")) return;
    const res = await fetch(api(`/messages/${m.id}/report`), { method: "POST" });
    setNotice(res.ok ? "Terima kasih, pesan sudah dilaporkan ke pengurus." : null);
    if (!res.ok) setError("Pesan gagal dilaporkan.");
  }

  return (
    <div className="chat-room">
      <div
        className="chat-log"
        role="log"
        aria-live="polite"
        aria-label="Pesan"
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {messages.length === 0 && <p className="muted chat-empty">Belum ada pesan. Jadilah yang pertama menyapa.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <div key={m.id} className={mine ? "chat-msg chat-mine" : "chat-msg"}>
              <div className="chat-meta">
                <strong>{mine ? "Saya" : m.sender_name}</strong> <span>{fmtTime(m.created_at)}</span>
              </div>
              <p className="chat-body">{m.body}</p>
              <div className="chat-actions">
                {!mine && <button type="button" className="chat-link" onClick={() => report(m)}>Laporkan</button>}
                {(mine || staff) && <button type="button" className="chat-link" onClick={() => remove(m)}>Hapus</button>}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {notice && <div className="alert alert-ok" role="status">{notice}</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {canWrite ? (
        <form className="chat-form" onSubmit={send}>
          <label htmlFor="chat-text" className="sr-only">Tulis pesan</label>
          <textarea
            id="chat-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            maxLength={2000}
            rows={2}
            placeholder="Tulis pesan…"
          />
          <button type="submit" className="btn" disabled={sending || !text.trim()}>
            {sending ? "Mengirim…" : "Kirim"}
          </button>
        </form>
      ) : (
        <p className="muted small chat-readonly">
          {muted ? "Anda sedang dibisukan oleh pengurus dan belum bisa mengirim pesan." : "Saluran ini hanya dapat ditulis oleh pengurus."}
        </p>
      )}
    </div>
  );
}
