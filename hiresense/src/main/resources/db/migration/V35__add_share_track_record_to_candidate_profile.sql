-- V35: Opt-in Cross-Drive Track Record Showcase on Candidate Reusable Profile

ALTER TABLE candidate_user_profiles
    ADD COLUMN IF NOT EXISTS share_track_record BOOLEAN NOT NULL DEFAULT FALSE;
