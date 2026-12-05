-- V19: Industry-standard invite-based account activation, email verification, and 6-digit OTP

ALTER TABLE users
    ALTER COLUMN password DROP NOT NULL;

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS account_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS invite_token VARCHAR(120),
    ADD COLUMN IF NOT EXISTS otp_code VARCHAR(10),
    ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS uk_users_invite_token
    ON users (invite_token)
    WHERE invite_token IS NOT NULL;

-- Existing users who already have passwords are marked verified & active
UPDATE users
SET email_verified = TRUE,
    account_status = 'ACTIVE'
WHERE password IS NOT NULL;
