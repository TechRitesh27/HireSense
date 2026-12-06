-- V26: Support multiple education and work experience entries for candidates and reusable profiles

ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS education_json TEXT,
    ADD COLUMN IF NOT EXISTS experience_json TEXT;

ALTER TABLE candidate_user_profiles
    ADD COLUMN IF NOT EXISTS education_json TEXT,
    ADD COLUMN IF NOT EXISTS experience_json TEXT;
