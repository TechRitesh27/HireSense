-- V22: Public hiring post fields on hiring_drives + email OTP verification table for public applicants

ALTER TABLE hiring_drives
    ADD COLUMN IF NOT EXISTS published_to_board BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS post_title VARCHAR(255),
    ADD COLUMN IF NOT EXISTS post_summary VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS location VARCHAR(150),
    ADD COLUMN IF NOT EXISTS employment_type VARCHAR(80);

CREATE TABLE IF NOT EXISTS email_verifications (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    email VARCHAR(255) NOT NULL,
    otp_code VARCHAR(10) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_token VARCHAR(120)
);

CREATE INDEX IF NOT EXISTS idx_email_verifications_email
    ON email_verifications (email, created_at DESC);
