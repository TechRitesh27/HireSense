-- V21: Corporate email domain matching, Candidate portal role, and MCQ + Coding Assessments

ALTER TABLE companies
    ADD COLUMN IF NOT EXISTS allowed_domain VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_companies_allowed_domain
    ON companies (allowed_domain);

CREATE TABLE IF NOT EXISTS round_assessments (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    interview_round_id UUID NOT NULL UNIQUE REFERENCES interview_rounds(id),
    title VARCHAR(255) NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 30,
    questions_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assessment_submissions (
    id UUID PRIMARY KEY,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    round_assessment_id UUID NOT NULL REFERENCES round_assessments(id),
    candidate_id UUID NOT NULL REFERENCES candidates(id),
    answers_json TEXT,
    code_submission TEXT,
    coding_language VARCHAR(50),
    mcq_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    submitted_at TIMESTAMP NOT NULL,
    CONSTRAINT uk_assessment_submission_candidate UNIQUE (round_assessment_id, candidate_id)
);
