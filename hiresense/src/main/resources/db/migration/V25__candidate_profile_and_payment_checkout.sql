-- V25: Reusable Candidate Account Profile + Test-Mode Payment Gateway fields on Invoices

CREATE TABLE IF NOT EXISTS candidate_user_profiles (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    phone VARCHAR(30),
    experience_type VARCHAR(30) DEFAULT 'FRESHER',
    experience_years DOUBLE PRECISION DEFAULT 0.0,
    current_company VARCHAR(255),
    current_job_role VARCHAR(255),
    college_name VARCHAR(255),
    degree VARCHAR(255),
    branch VARCHAR(255),
    graduation_year INTEGER,
    resume_url VARCHAR(1000),
    resume_file_name VARCHAR(255)
);

ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS payment_gateway VARCHAR(50) DEFAULT 'TEST_GATEWAY',
    ADD COLUMN IF NOT EXISTS payment_order_id VARCHAR(120),
    ADD COLUMN IF NOT EXISTS payment_id VARCHAR(120),
    ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50);
