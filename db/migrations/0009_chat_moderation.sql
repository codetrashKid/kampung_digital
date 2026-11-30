-- Moderasi chat: bisukan anggota (tidak bisa mengirim pesan sampai waktu tertentu) dan penyelesaian laporan pesan.
CREATE TABLE chat_mutes (
  community_id uuid NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muted_until  timestamptz NOT NULL,
  muted_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

ALTER TABLE chat_message_reports
  ADD COLUMN resolved_at timestamptz,
  ADD COLUMN resolved_by uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX idx_chat_reports_open ON chat_message_reports(community_id, created_at DESC) WHERE resolved_at IS NULL;
