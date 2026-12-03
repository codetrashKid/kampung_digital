-- Nomor darurat dan penting per lingkungan. Tampil untuk umum, jadi nomor pribadi hanya boleh diisi atas persetujuan pemiliknya.
CREATE TABLE emergency_contacts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id  uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  name          text NOT NULL,
  category      text NOT NULL CHECK (category IN ('darurat', 'keamanan', 'kesehatan', 'pengurus', 'layanan', 'lainnya')),
  phone         text NOT NULL,                        -- angka saja, boleh diawali +; nomor pendek (mis. 3 angka) diperbolehkan
  has_whatsapp  boolean NOT NULL DEFAULT false,
  note          text,
  sort_order    integer NOT NULL DEFAULT 100 CHECK (sort_order BETWEEN 0 AND 999),
  is_active     boolean NOT NULL DEFAULT true,
  created_by    uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);
CREATE INDEX idx_emergency_contacts_community ON emergency_contacts(community_id, category, sort_order) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_emergency_contacts_updated BEFORE UPDATE ON emergency_contacts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
