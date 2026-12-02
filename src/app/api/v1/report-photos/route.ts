import { NextResponse, type NextRequest } from "next/server";
import { withCommunity } from "@/lib/api";
import { clientIp } from "@/lib/request";
import { countFailures, recordFailure } from "@/lib/resident-queries";
import {
  MAX_PHOTO_BYTES,
  MAX_UPLOADS_PER_HOUR,
  StorageError,
  isStorageConfigured,
  newPhotoPath,
  photoToken,
  sniffImage,
  uploadObject,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/report-photos: unggah SATU foto laporan (isi permintaan = byte gambar mentah, JPEG/PNG/WebP, maks 4 MB).
 * Tanpa login (seperti form laporan), dibatasi per jaringan per jam. Jenis file dicek dari isinya, bukan dari header.
 * Mengembalikan {path, token}; keduanya dikirim kembali saat mengirim laporan. Foto belum terlihat siapa pun sampai
 * dilampirkan ke laporan dan laporan itu disetujui pengurus.
 */
export const POST = withCommunity(async (community, req: NextRequest) => {
  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "Unggah foto belum tersedia di lingkungan ini." }, { status: 503 });
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_PHOTO_BYTES) return NextResponse.json({ error: "Foto terlalu besar (maksimal 4 MB)." }, { status: 413 });

  const ip = await clientIp();
  if (ip && (await countFailures("photo_upload", ip, 60)) >= MAX_UPLOADS_PER_HOUR) {
    return NextResponse.json({ error: "Terlalu banyak unggahan dari jaringan Anda. Coba lagi dalam satu jam." }, { status: 429 });
  }

  const body = await req.arrayBuffer();
  if (body.byteLength === 0) return NextResponse.json({ error: "Foto kosong." }, { status: 400 });
  if (body.byteLength > MAX_PHOTO_BYTES) return NextResponse.json({ error: "Foto terlalu besar (maksimal 4 MB)." }, { status: 413 });
  const type = sniffImage(new Uint8Array(body));
  if (!type) return NextResponse.json({ error: "Format foto harus JPEG, PNG, atau WebP." }, { status: 415 });

  if (ip) await recordFailure("photo_upload", ip);
  const path = newPhotoPath(community.id, type.ext);
  try {
    await uploadObject(path, body, type.mime);
  } catch (err) {
    if (!(err instanceof StorageError)) throw err;
    console.error(err);
    return NextResponse.json({ error: "Foto gagal disimpan. Coba lagi." }, { status: 502 });
  }
  return NextResponse.json({ data: { path, token: photoToken(community.id, path) } }, { status: 201 });
});
