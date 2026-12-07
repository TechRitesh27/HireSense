-- V28: Add round elimination flag, candidate current round progression, and elimination tracking

ALTER TABLE interview_rounds
    ADD COLUMN IF NOT EXISTS is_elimination BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS current_round_id UUID REFERENCES interview_rounds(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS eliminated_round_id UUID REFERENCES interview_rounds(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS eliminated_round_name VARCHAR(255);
