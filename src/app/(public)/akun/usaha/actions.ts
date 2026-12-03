"use server";

import { notFound, redirect } from "next/navigation";
import { uniqueBusinessSlug, writeAudit } from "@/lib/admin-queries";
import { requireMember } from "@/lib/auth";
import { MAX_BUSINESSES_PER_RESIDENT, SUBMIT_LIMIT, needsReview, parseMyBusiness } from "@/lib/my-business";
import { listCategories } from "@/lib/queries";
import { isThrottled } from "@/lib/resident";
import {
  countFailures,
  createMyBusiness,
  deleteMyBusiness,
  getMyBusiness,
  recordFailure,
  resubmitMyBusiness,
  setMyBusinessHidden,
} from "@/lib/resident-queries";
import { isUuid } from "@/lib/validation";
import type { FormState } from "@/app/admin/actions";

const GENERIC_ERROR = "Terjadi kesalahan pada server. Coba lagi.";
// Memakai tabel pembatasan laju yang sama dengan login; di sini yang dihitung adalah pengiriman.
const BUCKET = "usaha-kirim";

export async function saveMyBusinessAction(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const { user, community } = await requireMember();
  if (id && !isUuid(id)) notFound();
  const parsed = parseMyBusiness(formData);
  if (!parsed.ok) return { errors: parsed.errors };
  let message = "terkirim";
  try {
    const current = id ? await getMyBusiness(community.id, user.id, id) : null;
    if (id && !current) notFound();
    if (current && !needsReview(current, parsed.value)) {
      message = "tetap";
    } else {
      if (isThrottled(await countFailures(BUCKET, user.id, SUBMIT_LIMIT.windowMinutes), SUBMIT_LIMIT.max)) {
        return { errors: ["Terlalu banyak pengiriman. Coba lagi satu jam lagi."] };
      }
      if (!(await listCategories()).some((c) => c.id === parsed.value.category_id)) return { errors: ["Pilih kategori."] };
      await recordFailure(BUCKET, user.id);
      let entityId = id;
      if (id) {
        if (!(await resubmitMyBusiness(community.id, user.id, id, parsed.value))) notFound();
      } else {
        entityId = await createMyBusiness(community.id, user.id, await uniqueBusinessSlug(community.id, parsed.value.name), parsed.value);
        if (!entityId) return { errors: [`Paling banyak ${MAX_BUSINESSES_PER_RESIDENT} usaha per warga.`] };
      }
      await writeAudit(community.id, user.id, id ? "business.resubmit" : "business.submit", "business", entityId!);
    }
  } catch (err) {
    // notFound() bekerja dengan melempar error khusus; jangan ditelan.
    if (typeof (err as { digest?: unknown } | null)?.digest === "string") throw err;
    console.error(err);
    return { errors: [GENERIC_ERROR] };
  }
  redirect(`/akun/usaha?pesan=${message}`);
}

export async function setMyBusinessHiddenAction(id: string, hidden: boolean): Promise<void> {
  const { user, community } = await requireMember();
  if (!isUuid(id) || !(await setMyBusinessHidden(community.id, user.id, id, hidden))) notFound();
  await writeAudit(community.id, user.id, hidden ? "business.owner_hide" : "business.owner_show", "business", id);
  redirect("/akun/usaha?pesan=tetap");
}

export async function deleteMyBusinessAction(id: string): Promise<void> {
  const { user, community } = await requireMember();
  if (!isUuid(id) || !(await deleteMyBusiness(community.id, user.id, id))) notFound();
  await writeAudit(community.id, user.id, "business.owner_delete", "business", id);
  redirect("/akun/usaha?pesan=dihapus");
}
