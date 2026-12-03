import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MyBusinessForm from "@/components/MyBusinessForm";
import { requireMember } from "@/lib/auth";
import { MAX_BUSINESSES_PER_RESIDENT } from "@/lib/my-business";
import { listCategories } from "@/lib/queries";
import { listMyBusinesses } from "@/lib/resident-queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Daftarkan usaha", robots: { index: false, follow: false } };

export default async function NewMyBusinessPage() {
  const { user, community } = await requireMember();
  if ((await listMyBusinesses(community.id, user.id)).length >= MAX_BUSINESSES_PER_RESIDENT) redirect("/akun/usaha");
  return (
    <div className="narrow">
      <h1>Daftarkan usaha</h1>
      <p className="muted">Usaha tampil di direktori setelah disetujui pengurus.</p>
      <MyBusinessForm categories={await listCategories()} />
    </div>
  );
}
