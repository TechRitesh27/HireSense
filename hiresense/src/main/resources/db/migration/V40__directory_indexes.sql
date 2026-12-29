-- Keep tenant, candidate and round lookups selective as application history grows.
CREATE INDEX IF NOT EXISTS ix_candidates_drive_created_page ON candidates (hiring_drive_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS ix_candidates_email_page ON candidates (lower(email), created_at DESC, id);
CREATE INDEX IF NOT EXISTS ix_drives_company_page ON hiring_drives (company_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS ix_drives_open_page ON hiring_drives (created_at DESC, id)
    WHERE status = 'ACTIVE' AND accepting_applications AND public_slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_rounds_drive_schedule ON interview_rounds (hiring_drive_id, round_order, created_at)
    WHERE NOT deleted;
CREATE INDEX IF NOT EXISTS ix_results_round_page ON evaluation_results (hiring_drive_id, interview_round_id, total_score DESC, candidate_id);
