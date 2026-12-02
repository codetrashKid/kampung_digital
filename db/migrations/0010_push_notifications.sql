-- Notifikasi push (Firebase Cloud Messaging).
-- device_tokens: satu baris per perangkat (token FCM) milik warga. Tabel ini SUDAH dibuat kerangkanya di 0001_init
-- (id, user_id, token unik, platform, created_at); di sini dilengkapi dengan community_id (semua query memfilternya)
-- dan updated_at. Token tidak berisi data pribadi, tetapi dianggap data pengguna: dihapus saat keluar, saat akun
-- dihapus, atau bila FCM menolaknya.
ALTER TABLE device_tokens ADD COLUMN IF NOT EXISTS community_id uuid REFERENCES communities(id) ON DELETE CASCADE;
ALTER TABLE device_tokens ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Baris lama (kerangka 0001 belum pernah dipakai kode) diisi dari keanggotaan pertama pemiliknya.
UPDATE device_tokens d
   SET community_id = (SELECT m.community_id FROM community_members m WHERE m.user_id = d.user_id ORDER BY m.joined_at LIMIT 1)
 WHERE d.community_id IS NULL;

-- Wajib terisi bila semua baris sudah berhasil diisi; baris tanpa lingkungan tidak pernah dipilih query mana pun.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM device_tokens WHERE community_id IS NULL) THEN
    ALTER TABLE device_tokens ALTER COLUMN community_id SET NOT NULL;
  END IF;
END $$;

-- Token sudah unik lewat UNIQUE di 0001 (dipakai ON CONFLICT (token)): satu token hanya milik satu akun.
CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON device_tokens(community_id, user_id);
DROP TRIGGER IF EXISTS trg_device_tokens_updated ON device_tokens;
CREATE TRIGGER trg_device_tokens_updated BEFORE UPDATE ON device_tokens
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Penanda agar pengumuman hanya dikirim sekali sebagai notifikasi (mengedit tidak mengirim ulang).
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS push_sent_at timestamptz;
