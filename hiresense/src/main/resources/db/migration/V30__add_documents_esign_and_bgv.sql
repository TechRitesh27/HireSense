-- V30: Hiring Documents, Dual E-Signature & Background Verification (BGV)

CREATE TABLE IF NOT EXISTS document_templates (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id  UUID REFERENCES companies(id) ON DELETE CASCADE,
    doc_type    VARCHAR(50)  NOT NULL,
    name        VARCHAR(200) NOT NULL,
    description VARCHAR(500),
    body_text   TEXT         NOT NULL,
    is_system   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS candidate_documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id      UUID         NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    hiring_drive_id UUID         NOT NULL REFERENCES hiring_drives(id) ON DELETE CASCADE,
    candidate_id    UUID         NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    template_id     UUID REFERENCES document_templates(id) ON DELETE SET NULL,
    doc_type        VARCHAR(50)  NOT NULL,
    title           VARCHAR(255) NOT NULL,
    body_text       TEXT         NOT NULL,
    terms_json      TEXT,
    content_sha256  VARCHAR(64),
    status          VARCHAR(40)  NOT NULL DEFAULT 'DRAFT',
    decline_reason  TEXT,
    expires_at      TIMESTAMP,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cand_docs_drive_cand
    ON candidate_documents(hiring_drive_id, candidate_id);
CREATE INDEX IF NOT EXISTS idx_cand_docs_candidate
    ON candidate_documents(candidate_id);

CREATE TABLE IF NOT EXISTS document_signatures (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id     UUID         NOT NULL REFERENCES candidate_documents(id) ON DELETE CASCADE,
    signer_role     VARCHAR(20)  NOT NULL,
    signer_user_id  UUID,
    signer_name     VARCHAR(200) NOT NULL,
    signer_email    VARCHAR(200),
    signer_title    VARCHAR(150),
    signature_data  TEXT         NOT NULL,
    document_sha256 VARCHAR(64),
    ip_address      VARCHAR(100),
    user_agent      VARCHAR(400),
    signed_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_doc_signer_role UNIQUE (document_id, signer_role)
);

CREATE TABLE IF NOT EXISTS bgv_cases (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id      UUID        NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    hiring_drive_id UUID        NOT NULL REFERENCES hiring_drives(id) ON DELETE CASCADE,
    candidate_id    UUID        NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
    status          VARCHAR(40) NOT NULL DEFAULT 'AWAITING_CANDIDATE',
    overall_notes   TEXT,
    completed_at    TIMESTAMP,
    created_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_bgv_case_drive_candidate UNIQUE (hiring_drive_id, candidate_id)
);

CREATE TABLE IF NOT EXISTS bgv_checks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bgv_case_id     UUID         NOT NULL REFERENCES bgv_cases(id) ON DELETE CASCADE,
    check_type      VARCHAR(50)  NOT NULL,
    label           VARCHAR(200) NOT NULL,
    status          VARCHAR(30)  NOT NULL DEFAULT 'PENDING',
    evidence_url    TEXT,
    candidate_notes TEXT,
    reviewer_notes  TEXT,
    verified_by     UUID,
    verified_at     TIMESTAMP,
    created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed Predefined System Templates
INSERT INTO document_templates (id, company_id, doc_type, name, description, body_text, is_system)
VALUES
(
    '11111111-1111-1111-1111-111111111101',
    NULL,
    'OFFER_LETTER',
    'Standard Full-Time Offer Letter',
    'Formal employment offer with compensation, joining date, probation, and acceptance terms.',
    'Dear {{candidateName}},

We are delighted to extend an offer of employment to you for the position of {{roleTitle}} at {{companyName}}.

1. Position & Reporting
You will be based in {{workLocation}} and will report to {{reportingManager}}. Your expected date of joining is {{joiningDate}}.

2. Compensation & Benefits
Your annual Cost to Company (CTC) will be {{compensationCtc}}, payable in accordance with {{companyName}} payroll policies and subject to applicable statutory deductions.

3. Probation & Confirmation
You will be on probation for a period of {{probationMonths}} months from your date of joining. Upon satisfactory completion, your employment will be confirmed in writing.

4. Background Verification & Pre-Conditions
This offer is contingent upon successful completion of background verification, submission of required academic/employment records, and signing of company confidentiality policies.

5. Offer Validity
Please review and electronically sign this offer letter on or before {{offerExpiryDate}} to confirm your acceptance.

We look forward to welcoming you to {{companyName}}!

Warm regards,
{{companyName}} Talent & People Operations',
    TRUE
),
(
    '11111111-1111-1111-1111-111111111102',
    NULL,
    'JOINING_LETTER',
    'Joining & Appointment Letter',
    'Official onboarding & appointment confirmation letter issued prior to or on joining day.',
    'Dear {{candidateName}},

Welcome to {{companyName}}! Further to your acceptance of our offer, we are pleased to formally appoint you as {{roleTitle}} effective {{joiningDate}}.

1. Work Location & Schedule
Your primary work location will be {{workLocation}}, reporting to {{reportingManager}}.

2. Compensation
Your annual compensation package (CTC) is {{compensationCtc}}, governed by standard company HR and payroll policies.

3. Code of Conduct & Policies
During your employment with {{companyName}}, you agree to abide by all company policies, information security guidelines, and confidentiality obligations.

Please countersign this Joining Letter to acknowledge receipt and confirm your onboarding.',
    TRUE
),
(
    '11111111-1111-1111-1111-111111111103',
    NULL,
    'INTERNSHIP_LETTER',
    'Internship Offer Letter',
    'Structured internship offer with stipend, duration, and mentorship details.',
    'Dear {{candidateName}},

We are excited to offer you an Internship as {{roleTitle}} at {{companyName}} starting {{joiningDate}}.

1. Location & Mentorship
You will work from {{workLocation}} under the guidance of {{reportingManager}}.

2. Stipend
You will receive a stipend of {{compensationCtc}} as per company payroll schedule.

3. Duration & Evaluation
This internship is governed by our standard internship terms and confidentiality agreement. Pre-placement conversion will be based on performance during the internship.

Please sign below on or before {{offerExpiryDate}} to accept this internship offer.',
    TRUE
),
(
    '11111111-1111-1111-1111-111111111104',
    NULL,
    'NDA',
    'Mutual Confidentiality & NDA',
    'Non-disclosure and intellectual property protection agreement for new hires.',
    'NON-DISCLOSURE AND CONFIDENTIALITY AGREEMENT

This Agreement is entered into between {{companyName}} ("Company") and {{candidateName}} ("Recipient"), effective {{joiningDate}}.

1. Confidential Information
Recipient acknowledges that during the course of engagement as {{roleTitle}}, they may have access to proprietary source code, business plans, customer data, and trade secrets ("Confidential Information").

2. Obligations
Recipient agrees to hold all Confidential Information in strict confidence, not disclose it to third parties, and use it solely for performing duties for {{companyName}}.

3. Intellectual Property
All work product, inventions, and software created within the scope of engagement with {{companyName}} shall be the sole property of {{companyName}}.

By signing below, both parties agree to the terms of this Confidentiality Agreement.',
    TRUE
)
ON CONFLICT (id) DO NOTHING;
