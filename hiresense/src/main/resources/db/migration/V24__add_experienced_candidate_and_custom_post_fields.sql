-- V24: Support experienced candidates, custom hiring post form fields, and applicant responses

ALTER TABLE candidates
    ALTER COLUMN college_name DROP NOT NULL,
    ALTER COLUMN degree DROP NOT NULL,
    ALTER COLUMN branch DROP NOT NULL,
    ALTER COLUMN graduation_year DROP NOT NULL;

ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS experience_type VARCHAR(30) DEFAULT 'FRESHER',
    ADD COLUMN IF NOT EXISTS experience_years DOUBLE PRECISION DEFAULT 0.0,
    ADD COLUMN IF NOT EXISTS current_company VARCHAR(255),
    ADD COLUMN IF NOT EXISTS current_job_role VARCHAR(255),
    ADD COLUMN IF NOT EXISTS custom_responses_json TEXT;

ALTER TABLE hiring_drives
    ADD COLUMN IF NOT EXISTS custom_fields_json TEXT;
