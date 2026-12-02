import { saveCameraAction } from "@/app/admin/actions";
import type { AdminCamera } from "@/lib/admin-queries";
import ActionForm from "./ActionForm";
import { CheckboxField, TextField } from "./Fields";

export default function CameraForm({ item }: { item?: AdminCamera }) {
  return (
    <ActionForm
      action={saveCameraAction.bind(null, item?.id ?? null)}
      cancelHref="/admin/cctv"
      submitLabel={item ? "Simpan perubahan" : "Simpan kamera"}
    >
      <TextField name="name" label="Nama kamera" defaultValue={item?.name} required maxLength={80} placeholder="Gerbang depan" />
      <TextField name="location_text" label="Lokasi" defaultValue={item?.location_text} maxLength={150} />
      <TextField name="stream_key" label="Kode siaran" defaultValue={item?.stream_key} required maxLength={40} placeholder="gerbang" hint="Huruf kecil, angka, atau tanda hubung. Harus sama dengan nama di perangkat perekam." />
      <TextField name="view_url" label="Alamat tonton" defaultValue={item?.view_url} maxLength={300} placeholder="http://localhost:8888/gerbang" hint="Boleh dikosongkan dulu. Jangan memasukkan kode verifikasi atau sandi kamera." />
      <CheckboxField name="record_enabled" label="Rekam video" defaultChecked={item?.record_enabled ?? false} />
      <TextField name="retention_days" label="Hapus rekaman otomatis setelah (hari)" inputMode="numeric" required maxLength={3} defaultValue={String(item?.retention_days ?? 7)} hint="Isi 0 bila rekaman tidak dihapus otomatis (disk bisa penuh)." />
      <CheckboxField name="is_active" label="Kamera aktif" defaultChecked={item?.is_active ?? true} />
    </ActionForm>
  );
}
