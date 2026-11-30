-- Fase C: chat saluran lingkungan dan grup warga.
-- Saluran = dibuat sistem per lingkungan (semua warga aktif boleh baca; penulisan bisa dibatasi pengurus).
-- Grup = dibuat warga; hanya anggota di chat_members yang boleh membaca.

CREATE TYPE chat_channel_kind AS ENUM ('saluran', 'grup');

CREATE TABLE chat_channels (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id     uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  kind             chat_channel_kind NOT NULL,
  slug             text,                              -- hanya saluran sistem, mis. 'pengumuman'
  name             text NOT NULL,
  staff_only_write boolean NOT NULL DEFAULT false,    -- true = hanya pengurus/admin yang boleh menulis
  created_by       uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  CHECK (kind = 'grup' OR slug IS NOT NULL)
);
CREATE UNIQUE INDEX uq_chat_channel_slug ON chat_channels(community_id, slug)
  WHERE slug IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_chat_channels_community ON chat_channels(community_id, kind) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_chat_channels_updated BEFORE UPDATE ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Keanggotaan grup + penanda terakhir dibaca. Untuk saluran, baris dibuat saat warga pertama membuka saluran.
CREATE TABLE chat_members (
  channel_id    uuid NOT NULL REFERENCES chat_channels(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  community_id  uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  last_read_seq bigint NOT NULL DEFAULT 0,
  joined_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (channel_id, user_id)
);
CREATE INDEX idx_chat_members_user ON chat_members(community_id, user_id);

CREATE TABLE chat_messages (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq          bigint GENERATED ALWAYS AS IDENTITY,   -- urutan global; dipakai sebagai kursor polling
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  channel_id   uuid NOT NULL REFERENCES chat_channels(id) ON DELETE CASCADE,
  sender_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  body         text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  deleted_by   uuid REFERENCES users(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX uq_chat_messages_seq ON chat_messages(seq);
CREATE INDEX idx_chat_messages_channel ON chat_messages(channel_id, seq DESC);
CREATE INDEX idx_chat_messages_sender_time ON chat_messages(sender_id, created_at DESC);

-- Laporan pesan oleh warga untuk ditinjau pengurus.
CREATE TABLE chat_message_reports (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  message_id   uuid NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  reporter_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, reporter_id)
);
CREATE INDEX idx_chat_reports_community ON chat_message_reports(community_id, created_at DESC);
