-- V18: Round ordering, round-by-round shortlisting, and multi-round interviewer assignment support

ALTER TABLE interview_rounds
    ADD COLUMN IF NOT EXISTS round_order INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS cutoff_score DOUBLE PRECISION DEFAULT 0.0;

ALTER TABLE evaluation_results
    ADD COLUMN IF NOT EXISTS shortlisted BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE interviewer_assignments
    ADD COLUMN IF NOT EXISTS interview_round_id UUID REFERENCES interview_rounds(id);

ALTER TABLE interviewer_assignments
    DROP CONSTRAINT IF EXISTS uk_interviewer_assignment;

ALTER TABLE interviewer_assignments
    ADD CONSTRAINT uk_assignment_drive_round_interviewer_cand
        UNIQUE (hiring_drive_id, interview_round_id, interviewer_id, candidate_id);
