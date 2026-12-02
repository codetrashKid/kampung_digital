-- Daftar kamera CCTV lingkungan, hanya dikelola dan dilihat pengurus.
-- Video dan rekaman TIDAK disimpan di sini: perangkat di lokasi (mis. MediaMTX) yang menyiarkan dan merekam.
-- Sandi atau kode verifikasi kamera juga tidak disimpan; cukup ada di perangkat tersebut.
CREATE TABLE cctv_cameras (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id   uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  name           text NOT NULL,
  location_text  text,
  stream_key     text NOT NULL,                       -- nama path di perangkat perekam
  view_url       text,                                -- alamat siaran langsung, tanpa nama pengguna/sandi
  record_enabled boolean NOT NULL DEFAULT false,
  retention_days integer NOT NULL DEFAULT 7 CHECK (retention_days BETWEEN 0 AND 365),  -- 0 = tidak dihapus otomatis
  is_active      boolean NOT NULL DEFAULT true,
  created_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE UNIQUE INDEX uq_cctv_stream_key ON cctv_cameras(community_id, stream_key) WHERE deleted_at IS NULL;
CREATE INDEX idx_cctv_community ON cctv_cameras(community_id, name) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_cctv_cameras_updated BEFORE UPDATE ON cctv_cameras
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
