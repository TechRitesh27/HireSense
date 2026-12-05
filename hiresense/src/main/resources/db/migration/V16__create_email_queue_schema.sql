-- V16: Transactional Outbox / Email Message Queue for asynchronous SMTP delivery with retries

CREATE TABLE IF NOT EXISTS email_queue (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    company_id UUID,
    recipient_email VARCHAR(255) NOT NULL,
    recipient_name VARCHAR(255),
    subject VARCHAR(500) NOT NULL,
    body TEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 3,
    next_retry_at TIMESTAMP NOT NULL,
    sent_at TIMESTAMP,
    error_message VARCHAR(1000)
);

CREATE INDEX IF NOT EXISTS idx_email_queue_status_next_retry
    ON email_queue (status, next_retry_at);
