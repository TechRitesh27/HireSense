-- V33: Organization RBAC (Custom Roles & Permissions) and Verified Document Signatories

CREATE TABLE IF NOT EXISTS company_roles (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id       UUID         NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name             VARCHAR(120) NOT NULL,
    description      VARCHAR(500),
    permissions_json TEXT         NOT NULL,
    is_default       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_company_role_name UNIQUE (company_id, name)
);

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS company_role_id UUID REFERENCES company_roles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS job_title VARCHAR(150);

ALTER TABLE candidate_documents
    ADD COLUMN IF NOT EXISTS designated_signer_id UUID REFERENCES users(id) ON DELETE SET NULL;
