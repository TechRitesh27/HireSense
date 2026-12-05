-- V17: Add Job Description, required skills, and public apply slug to hiring_drives,
-- and JD match score + matched/missing skills to candidate_profiles.

ALTER TABLE hiring_drives
    ADD COLUMN IF NOT EXISTS job_description TEXT,
    ADD COLUMN IF NOT EXISTS required_skills VARCHAR(2000),
    ADD COLUMN IF NOT EXISTS public_slug VARCHAR(120);

CREATE UNIQUE INDEX IF NOT EXISTS uk_hiring_drives_public_slug
    ON hiring_drives (public_slug)
    WHERE public_slug IS NOT NULL;

ALTER TABLE candidate_profiles
    ADD COLUMN IF NOT EXISTS jd_match_score INTEGER,
    ADD COLUMN IF NOT EXISTS matched_skills VARCHAR(2000),
    ADD COLUMN IF NOT EXISTS missing_skills VARCHAR(2000);
