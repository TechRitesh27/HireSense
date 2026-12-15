-- V36: Autonomous AI Conversational Interviewer Rounds, Sessions & Transcripts

ALTER TABLE interview_rounds
    ADD COLUMN IF NOT EXISTS ai_conducted BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS ai_question_count INTEGER DEFAULT 5,
    ADD COLUMN IF NOT EXISTS ai_difficulty VARCHAR(20) DEFAULT 'MEDIUM',
    ADD COLUMN IF NOT EXISTS ai_topics TEXT;

CREATE TABLE IF NOT EXISTS ai_interview_sessions (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hiring_drive_id          UUID        NOT NULL REFERENCES hiring_drives(id) ON DELETE CASCADE,
    interview_round_id       UUID        NOT NULL REFERENCES interview_rounds(id) ON DELETE CASCADE,
    candidate_id             UUID        NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    status                   VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS',
    total_questions          INTEGER     NOT NULL DEFAULT 5,
    current_question_index   INTEGER     NOT NULL DEFAULT 1,
    followup_used_current    BOOLEAN     NOT NULL DEFAULT FALSE,
    overall_score            DOUBLE PRECISION,
    ai_summary               TEXT,
    started_at               TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at             TIMESTAMP,
    created_at               TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at               TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ai_session_cand_round UNIQUE (candidate_id, interview_round_id)
);

CREATE TABLE IF NOT EXISTS ai_interview_turns (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ai_session_id         UUID        NOT NULL REFERENCES ai_interview_sessions(id) ON DELETE CASCADE,
    turn_order            INTEGER     NOT NULL,
    skill                 VARCHAR(120),
    question_text         TEXT        NOT NULL,
    candidate_answer      TEXT,
    ai_reply              TEXT,
    understanding_summary TEXT,
    score_out_of_10       INTEGER,
    verdict               VARCHAR(20),
    is_followup           BOOLEAN     NOT NULL DEFAULT FALSE,
    answered_at           TIMESTAMP,
    created_at            TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);
