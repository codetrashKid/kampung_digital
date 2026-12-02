"use client";

import { useRef, useState } from "react";

const MAX_PHOTOS = 3;
const MAX_SIDE = 1600;

type Item = { id: number; preview: string; ref?: string; error?: string };

/** Mengecilkan foto lewat canvas: sekaligus membuang metadata EXIF (termasuk lokasi GPS) karena gambar digambar ulang. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.82));
  if (!blob) throw new Error("Foto tidak bisa diproses.");
  return blob;
}

/**
 * Pilih/ambil foto lampiran laporan (maks 3). Di ponsel, "Ambil foto" membuka kamera langsung.
 * Tiap foto diunggah ke /api/v1/report-photos; hasilnya ("path|token") dikirim bersama form lewat input tersembunyi "photo".
 */
export default function PhotoPicker() {
  const [items, setItems] = useState<Item[]>([]);
  const nextId = useRef(1);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const patch = (id: number, p: Partial<Item>) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i)));

  async function add(files: FileList | null) {
    if (!files) return;
    const room = MAX_PHOTOS - items.length;
    for (const file of Array.from(files).slice(0, Math.max(room, 0))) {
      const id = nextId.current++;
      setItems((cur) => [...cur, { id, preview: URL.createObjectURL(file) }]);
      try {
        const blob = await shrink(file);
        const res = await fetch("/api/v1/report-photos", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
        const json = (await res.json().catch(() => ({}))) as { data?: { path: string; token: string }; error?: string };
        if (!res.ok || !json.data) throw new Error(json.error ?? "Foto gagal diunggah.");
        patch(id, { ref: `${json.data.path}|${json.data.token}` });
      } catch (err) {
        patch(id, { error: err instanceof Error ? err.message : "Foto gagal diunggah." });
      }
    }
    if (cameraRef.current) cameraRef.current.value = "";
    if (galleryRef.current) galleryRef.current.value = "";
  }

  const remove = (id: number) =>
    setItems((cur) => {
      const gone = cur.find((i) => i.id === id);
      if (gone) URL.revokeObjectURL(gone.preview);
      return cur.filter((i) => i.id !== id);
    });

  const uploading = items.some((i) => !i.ref && !i.error);

  return (
    <div className="photo-picker field">
      <span className="label">Foto (boleh dikosongkan, maksimal {MAX_PHOTOS})</span>
      {items.length < MAX_PHOTOS && (
        <div className="row-actions">
          <button type="button" className="btn btn-light btn-sm" onClick={() => cameraRef.current?.click()}>📷 Ambil foto</button>
          <button type="button" className="btn btn-light btn-sm" onClick={() => galleryRef.current?.click()}>🖼️ Pilih dari galeri</button>
        </div>
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => add(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => add(e.target.files)} />
      <div className="report-photos">
        {items.map((i) => (
          <div key={i.id} className="photo-item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={i.preview} alt="Pratinjau foto" style={{ opacity: i.ref ? 1 : 0.5 }} />
            <button type="button" onClick={() => remove(i.id)} aria-label="Hapus foto">×</button>
            {i.ref && <input type="hidden" name="photo" value={i.ref} />}
            {i.error && <p className="muted small" role="alert">{i.error}</p>}
          </div>
        ))}
      </div>
      {uploading && <p className="muted small" role="status">Mengunggah foto… tunggu sebentar sebelum mengirim laporan.</p>}
      <p className="muted small">
        Foto dikecilkan dan data lokasi (EXIF) dibuang. Hindari memotret wajah atau plat nomor. Foto hanya tampil publik bila pengurus menyetujui laporan.
      </p>
    </div>
  );
}
