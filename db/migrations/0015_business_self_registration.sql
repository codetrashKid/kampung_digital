-- Pendaftaran usaha oleh warga. Kolom status (pending/active/rejected) sudah ada sejak 0001.
ALTER TABLE businesses
  ADD COLUMN self_registered  boolean NOT NULL DEFAULT false,  -- didaftarkan warga sendiri (bukan diinput pengurus)
  ADD COLUMN owner_hidden     boolean NOT NULL DEFAULT false,  -- disembunyikan pemilik; terpisah dari status agar tidak melangkahi pengurus
  ADD COLUMN rejection_reason text,
  ADD COLUMN reviewed_at      timestamptz,
  ADD COLUMN reviewed_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN phone_consent_at timestamptz;                     -- kapan pemilik menyetujui nomor WhatsApp tampil untuk umum
CREATE INDEX idx_businesses_owner ON businesses(community_id, owner_id) WHERE deleted_at IS NULL;
