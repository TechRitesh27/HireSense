-- The reusable account profile and each opt-in application copy have independent lifetimes.
ALTER TABLE candidate_user_profiles ADD COLUMN career_details_json TEXT;
ALTER TABLE candidates ADD COLUMN career_details_json TEXT;
