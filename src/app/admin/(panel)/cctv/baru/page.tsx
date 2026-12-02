import type { Metadata } from "next";
import CameraForm from "@/components/admin/CameraForm";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Tambah kamera" };

export default async function NewCameraPage() {
  await requireAdmin();
  return (
    <>
      <div className="page-head"><h1>Tambah kamera</h1></div>
      <CameraForm />
    </>
  );
}
