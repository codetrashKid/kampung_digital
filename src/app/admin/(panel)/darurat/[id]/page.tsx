import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContactForm from "@/components/admin/ContactForm";
import { adminGetContact } from "@/lib/admin-queries";
import { requireAdmin } from "@/lib/auth";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Ubah nomor" };

type Props = { params: Promise<{ id: string }> };

export default async function EditContactPage({ params }: Props) {
  const { community } = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const item = await adminGetContact(community.id, id);
  if (!item) notFound();
  return (
    <>
      <div className="page-head"><h1>Ubah nomor</h1></div>
      <ContactForm item={item} />
    </>
  );
}
