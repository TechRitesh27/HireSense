-- V23: Track otp_sent_at on users for backend-enforced OTP resend cooldown timer

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS otp_sent_at TIMESTAMP;
