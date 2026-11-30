import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { parseDirectoryQuery } from "@/lib/resident";
import { listDirectory } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Direktori Warga", robots: { index: false, follow: false } };

const LIMIT = 100;

type Props = { searchParams: Promise<{ q?: string }> };

export default async function DirectoryPage({ searchParams }: Props) {
  const { community } = await requireMember();
  const { q: rawQ } = await searchParams;
  const q = parseDirectoryQuery(rawQ);
  const entries = await listDirectory(community.id, q, LIMIT);

  return (
    <div className="narrow">
      <h1>Direktori Warga</h1>
      <p className="muted">
        Warga {community.name} yang bersedia tampil. Hanya nama dan blok yang ditampilkan. Ingin tampil atau tidak? Atur di{" "}
        <Link href="/akun">Akun saya</Link>.
      </p>

      <form method="get" className="search" role="search">
        <label htmlFor="q" className="sr-only">Cari nama atau blok</label>
        <input id="q" name="q" type="search" defaultValue={q ? q.replace(/\\([\\%_])/g, "$1") : ""} maxLength={60} placeholder="Cari nama atau blok…" />
        <button type="submit" className="btn">Cari</button>
      </form>

      {entries.length === 0 ? (
        <p className="empty">{q ? "Tidak ada warga yang cocok." : "Belum ada warga yang memilih tampil di direktori."}</p>
      ) : (
        <ul className="chat-list">
          {entries.map((e) => (
            <li key={e.user_id} className="chat-item">
              <span className="chat-item-main">
                <strong>{e.full_name}</strong>
                <small>{e.address_block ?? "Blok belum diisi"}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {entries.length >= LIMIT && <p className="muted small">Menampilkan {LIMIT} warga pertama. Persempit dengan pencarian.</p>}
    </div>
  );
}
