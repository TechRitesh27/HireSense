-- V34: Persistent Activity & Audit Logs for logins, RBAC, documents, BGV, and hiring decisions

CREATE TABLE IF NOT EXISTS activity_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id  UUID REFERENCES companies(id) ON DELETE CASCADE,
    actor_id    UUID,
    actor_name  VARCHAR(200),
    actor_email VARCHAR(200),
    category    VARCHAR(50)  NOT NULL,
    action      VARCHAR(100) NOT NULL,
    target_type VARCHAR(80),
    target_id   VARCHAR(100),
    details     TEXT,
    ip_address  VARCHAR(100),
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_company_created
    ON activity_logs(company_id, created_at DESC);
