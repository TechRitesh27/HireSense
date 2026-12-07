-- V29: Remove 1000-char limit on descriptions and add structured job posting fields

ALTER TABLE hiring_drives
    ALTER COLUMN description TYPE TEXT,
    ALTER COLUMN post_summary TYPE TEXT,
    ALTER COLUMN required_skills TYPE TEXT;

ALTER TABLE hiring_drives
    ADD COLUMN IF NOT EXISTS experience_range VARCHAR(120),
    ADD COLUMN IF NOT EXISTS salary_range VARCHAR(120),
    ADD COLUMN IF NOT EXISTS key_responsibilities TEXT,
    ADD COLUMN IF NOT EXISTS qualifications TEXT,
    ADD COLUMN IF NOT EXISTS other_details TEXT;
