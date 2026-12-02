import { getDb } from "./db";

// Hanya dipanggil dengan userId milik sesi yang sedang login. Jangan dipakai di panel pengurus.

export async function getPrivateDataEnc(communityId: string, userId: string): Promise<string | null> {
  const sql = getDb();
  const rows = await sql<{ data_enc: string }[]>`
    select data_enc from resident_private_data where community_id = ${communityId} and user_id = ${userId} limit 1`;
  return rows[0]?.data_enc ?? null;
}

export async function savePrivateDataEnc(communityId: string, userId: string, dataEnc: string): Promise<void> {
  const sql = getDb();
  await sql`
    insert into resident_private_data (community_id, user_id, data_enc, consented_at)
    values (${communityId}, ${userId}, ${dataEnc}, now())
    on conflict (community_id, user_id) do update set data_enc = excluded.data_enc, consented_at = now()`;
}

export async function deletePrivateData(communityId: string, userId: string): Promise<void> {
  const sql = getDb();
  await sql`delete from resident_private_data where community_id = ${communityId} and user_id = ${userId}`;
}
