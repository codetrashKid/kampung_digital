import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MyBusinessForm from "@/components/MyBusinessForm";
import { requireMember } from "@/lib/auth";
import { listCategories } from "@/lib/queries";
import { getMyBusiness } from "@/lib/resident-queries";
import { isUuid } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ubah usaha", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }> };

export default async function EditMyBusinessPage({ params }: Props) {
  const { user, community } = await requireMember();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const business = await getMyBusiness(community.id, user.id, id);
  if (!business) notFound();
  return (
    <div className="narrow">
      <h1>Ubah usaha</h1>
      <div className="alert alert-error">
        Mengubah isi usaha membuatnya <strong>diperiksa ulang</strong> dan tidak tampil sampai disetujui pengurus.
      </div>
      <MyBusinessForm categories={await listCategories()} business={business} />
    </div>
  );
}
