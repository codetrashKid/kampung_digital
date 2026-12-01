-- Notifikasi push (Firebase Cloud Messaging).
-- device_tokens: satu baris per perangkat (token FCM) milik warga. Token tidak berisi data pribadi,
-- tetapi dianggap data pengguna: dihapus saat keluar, saat akun dihapus, atau bila FCM menolaknya.
CREATE TABLE device_tokens (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token        text NOT NULL,
  platform     text NOT NULL CHECK (platform IN ('android', 'ios')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
-- Satu token hanya milik satu akun pada satu waktu (perangkat dipakai bergantian).
CREATE UNIQUE INDEX uq_device_tokens_token ON device_tokens(token);
CREATE INDEX idx_device_tokens_user ON device_tokens(community_id, user_id);
CREATE TRIGGER trg_device_tokens_updated BEFORE UPDATE ON device_tokens
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Penanda agar pengumuman hanya dikirim sekali sebagai notifikasi (mengedit tidak mengirim ulang).
ALTER TABLE announcements ADD COLUMN push_sent_at timestamptz;
