-- V37: Soft delete support for interview_rounds without FK or unique-name errors

ALTER TABLE interview_rounds
    ADD COLUMN IF NOT EXISTS deleted    BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;

-- Replace strict unique constraint with partial unique index on active (non-deleted) rounds
ALTER TABLE interview_rounds
    DROP CONSTRAINT IF EXISTS uk_interview_round_hiring_drive_name;

CREATE UNIQUE INDEX IF NOT EXISTS uk_interview_round_hiring_drive_name_active
    ON interview_rounds (hiring_drive_id, name)
    WHERE deleted = FALSE;
