-- Data privat warga (NIK, nomor KK), opsional dan hanya untuk dilihat pemiliknya.
-- Database hanya menyimpan teks sandi (AES-256-GCM); kuncinya ada di env PRIVATE_DATA_KEY, bukan di database.
-- Baris dihapus permanen saat warga menghapusnya, menghapus akun, atau sandinya diatur ulang pengurus.
CREATE TABLE resident_private_data (
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data_enc     text NOT NULL,
  consented_at timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);
CREATE INDEX idx_resident_private_user ON resident_private_data(user_id);
CREATE TRIGGER trg_resident_private_updated BEFORE UPDATE ON resident_private_data
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
