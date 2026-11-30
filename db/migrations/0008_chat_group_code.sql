-- Grup chat: kode gabung per grup (dibagikan pembuat grup; mirip kode undangan RT).
ALTER TABLE chat_channels ADD COLUMN join_code text;
CREATE UNIQUE INDEX uq_chat_join_code ON chat_channels(join_code)
  WHERE join_code IS NOT NULL AND deleted_at IS NULL;
