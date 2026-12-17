ALTER TABLE interview_rounds
    ADD COLUMN IF NOT EXISTS ai_question_style TEXT,
    ADD COLUMN IF NOT EXISTS ai_use_resume_skills BOOLEAN NOT NULL DEFAULT TRUE;
