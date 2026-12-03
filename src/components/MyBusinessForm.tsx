import { saveMyBusinessAction } from "@/app/(public)/akun/usaha/actions";
import ActionForm from "@/components/admin/ActionForm";
import { CheckboxField, SelectField, TextArea, TextField } from "@/components/admin/Fields";
import type { Category } from "@/lib/queries";
import type { MyBusiness } from "@/lib/resident-queries";

export default function MyBusinessForm({ categories, business }: { categories: Category[]; business?: MyBusiness }) {
  return (
    <ActionForm
      action={saveMyBusinessAction.bind(null, business?.id ?? null)}
      cancelHref="/akun/usaha"
      submitLabel={business ? "Simpan perubahan" : "Kirim untuk diperiksa"}
    >
      <TextField name="name" label="Nama usaha" required maxLength={120} defaultValue={business?.name} />
      <SelectField
        name="category_id"
        label="Kategori"
        required
        defaultValue={business?.category_id ?? ""}
        options={[{ value: "", label: "Pilih kategori" }, ...categories.map((c) => ({ value: c.id, label: `${c.icon ?? ""} ${c.name}`.trim() }))]}
      />
      <TextArea name="description" label="Deskripsi" required maxLength={2000} defaultValue={business?.description} hint="Ceritakan singkat produk atau jasanya (minimal 10 karakter)." />
      <TextField name="address" label="Alamat usaha" maxLength={255} defaultValue={business?.address} />
      <TextField name="phone_wa" label="Nomor WhatsApp usaha (boleh dikosongkan)" type="tel" inputMode="tel" maxLength={25} defaultValue={business?.phone_wa} placeholder="0812-3456-7890" />
      <CheckboxField name="phone_consent" label="Saya setuju nomor WhatsApp ini ditampilkan untuk umum" defaultChecked={Boolean(business?.phone_wa)} />
    </ActionForm>
  );
}
