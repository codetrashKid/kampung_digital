import { saveContactAction } from "@/app/admin/actions";
import type { AdminContact } from "@/lib/admin-queries";
import { CONTACT_CATEGORIES } from "@/lib/emergency";
import ActionForm from "./ActionForm";
import { CheckboxField, SelectField, TextField } from "./Fields";

export default function ContactForm({ item }: { item?: AdminContact }) {
  return (
    <ActionForm
      action={saveContactAction.bind(null, item?.id ?? null)}
      cancelHref="/admin/darurat"
      submitLabel={item ? "Simpan perubahan" : "Simpan nomor"}
    >
      <TextField name="name" label="Nama kontak" defaultValue={item?.name} required maxLength={80} placeholder="Pos satpam" />
      <SelectField name="category" label="Kategori" options={[...CONTACT_CATEGORIES]} defaultValue={item?.category ?? "darurat"} required />
      <TextField name="phone" label="Nomor telepon" type="tel" inputMode="tel" defaultValue={item?.phone} required maxLength={25} hint="Boleh nomor pendek, telepon rumah, atau ponsel." />
      <CheckboxField name="has_whatsapp" label="Nomor ini bisa dihubungi lewat WhatsApp" defaultChecked={item?.has_whatsapp ?? false} />
      <TextField name="note" label="Keterangan" defaultValue={item?.note} maxLength={200} placeholder="Jaga 24 jam" />
      <TextField name="sort_order" label="Urutan tampil" inputMode="numeric" required maxLength={3} defaultValue={String(item?.sort_order ?? 100)} hint="Angka kecil tampil lebih dulu dalam kategorinya." />
      <CheckboxField name="is_active" label="Tampilkan di situs" defaultChecked={item?.is_active ?? true} />
      <CheckboxField name="consent" label="Nomor ini boleh ditampilkan untuk umum (nomor instansi, atau pemilik nomor pribadi sudah setuju) *" defaultChecked={Boolean(item)} />
    </ActionForm>
  );
}
