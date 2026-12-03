import type { Metadata } from "next";
import ContactForm from "@/components/admin/ContactForm";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Tambah nomor" };

export default async function NewContactPage() {
  await requireAdmin();
  return (
    <>
      <div className="page-head"><h1>Tambah nomor</h1></div>
      <ContactForm />
    </>
  );
}
