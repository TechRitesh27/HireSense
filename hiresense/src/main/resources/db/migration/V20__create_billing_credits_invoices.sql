-- V20: Subscription packs, company credits, credit ledger, and invoices

ALTER TABLE companies
    ADD COLUMN IF NOT EXISTS credit_balance INTEGER NOT NULL DEFAULT 3;

CREATE TABLE IF NOT EXISTS subscription_packs (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(500),
    credits INTEGER NOT NULL,
    price_inr DOUBLE PRECISION NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS credit_transactions (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    company_id UUID NOT NULL REFERENCES companies(id),
    type VARCHAR(30) NOT NULL,
    credits_delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    description VARCHAR(500) NOT NULL,
    hiring_drive_id UUID
);

CREATE INDEX IF NOT EXISTS idx_credit_tx_company_created
    ON credit_transactions (company_id, created_at DESC);

CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    invoice_number VARCHAR(50) NOT NULL UNIQUE,
    company_id UUID NOT NULL REFERENCES companies(id),
    subscription_pack_id UUID REFERENCES subscription_packs(id),
    pack_name VARCHAR(100) NOT NULL,
    credits_added INTEGER NOT NULL,
    amount_inr DOUBLE PRECISION NOT NULL,
    status VARCHAR(30) NOT NULL,
    issued_at TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_company_issued
    ON invoices (company_id, issued_at DESC);

-- Seed default subscription packs
INSERT INTO subscription_packs (id, created_at, updated_at, name, description, credits, price_inr, active)
VALUES
    ('11111111-1111-1111-1111-111111111101', NOW(), NOW(), 'Starter Pack', 'Ideal for small IT teams running up to 5 technical hiring drives.', 5, 2499.0, TRUE),
    ('11111111-1111-1111-1111-111111111102', NOW(), NOW(), 'Growth Pack', 'Designed for recurring campus & lateral drives with 20 drive credits.', 20, 7999.0, TRUE),
    ('11111111-1111-1111-1111-111111111103', NOW(), NOW(), 'Enterprise Pack', 'High-volume recruitment pack with 100 hiring drive credits.', 100, 29999.0, TRUE)
ON CONFLICT (name) DO NOTHING;
