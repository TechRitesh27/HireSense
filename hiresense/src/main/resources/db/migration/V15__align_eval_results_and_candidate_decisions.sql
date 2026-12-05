-- V15: Fix evaluation_results unique constraint to include interview_round_id
-- and add decision_notes to candidates for human-in-the-loop hiring decisions.

ALTER TABLE evaluation_results
    DROP CONSTRAINT IF EXISTS uk_eval_result_candidate_drive;

ALTER TABLE evaluation_results
    ADD CONSTRAINT uk_eval_result_candidate_drive_round
        UNIQUE (candidate_id, hiring_drive_id, interview_round_id);

ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS decision_notes VARCHAR(1000);
