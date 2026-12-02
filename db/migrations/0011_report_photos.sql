-- Foto lampiran laporan warga. Berkas disimpan di Supabase Storage (bucket privat); database hanya menyimpan path.
-- Foto hanya diberikan lewat tautan bertanda tangan berumur pendek: ke pengurus, atau ke publik bila laporan disetujui.
CREATE TABLE report_photos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  report_id    uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_report_photos_path ON report_photos(storage_path);
CREATE INDEX idx_report_photos_report ON report_photos(community_id, report_id, created_at);
