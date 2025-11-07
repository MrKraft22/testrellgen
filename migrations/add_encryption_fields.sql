-- Migration: Add encryption fields to user_api_keys table
-- Date: 2024-11-02
-- Description: Adds encryptionIv and encryptionTag fields for AES-256-GCM encryption

-- Step 1: Add new columns (nullable initially for backward compatibility)
ALTER TABLE user_api_keys 
  ADD COLUMN IF NOT EXISTS encryption_iv TEXT,
  ADD COLUMN IF NOT EXISTS encryption_tag TEXT;

-- Step 2: Add comment for documentation
COMMENT ON COLUMN user_api_keys.encryption_iv IS 'Initialization Vector for AES-256-GCM encryption';
COMMENT ON COLUMN user_api_keys.encryption_tag IS 'Authentication Tag for AES-256-GCM encryption';
COMMENT ON COLUMN user_api_keys.api_key IS 'Encrypted API key using AES-256-GCM';

-- Step 3: После миграции существующих данных (с помощью Node.js script),
-- можно сделать колонки обязательными:
-- ALTER TABLE user_api_keys 
--   ALTER COLUMN encryption_iv SET NOT NULL,
--   ALTER COLUMN encryption_tag SET NOT NULL;

-- Rollback (если нужно откатить):
-- ALTER TABLE user_api_keys 
--   DROP COLUMN IF EXISTS encryption_iv,
--   DROP COLUMN IF EXISTS encryption_tag;
