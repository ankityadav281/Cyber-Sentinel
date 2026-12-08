-- Migration 004: Add family_id to refresh_tokens for token family reuse detection
ALTER TABLE refresh_tokens
    ADD COLUMN IF NOT EXISTS family_id UUID;

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id ON refresh_tokens (family_id);
