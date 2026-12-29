CREATE TABLE badge_requests (
    id uuid PRIMARY KEY,
    applicant_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
    current_request boolean NOT NULL DEFAULT true,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    legal_name varchar(180),
    jurisdiction varchar(100),
    registration varchar(100),
    domain_token uuid,
    state varchar(20) NOT NULL DEFAULT 'PENDING'
        CHECK (state IN ('PENDING','CHANGES','APPROVED','DECLINED','REVOKED','WITHDRAWN')),
    prior_reviewer uuid,
    reviewer_id uuid,
    reason varchar(500),
    method varchar(30),
    decided_at timestamptz,
    expires_at timestamptz,
    CHECK (reviewer_id IS DISTINCT FROM applicant_id),
    CHECK (state <> 'APPROVED' OR (method IS NOT NULL AND reviewer_id IS NOT NULL AND expires_at > decided_at AND expires_at IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX badge_company_current ON badge_requests(company_id)
    WHERE current_request AND company_id IS NOT NULL;
CREATE UNIQUE INDEX badge_person_current ON badge_requests(applicant_id)
    WHERE current_request AND company_id IS NULL;
CREATE INDEX badge_inbox ON badge_requests(state,submitted_at,id) WHERE current_request;
CREATE INDEX badge_applicant ON badge_requests(applicant_id) WHERE current_request;

CREATE TABLE badge_events (
    id bigserial PRIMARY KEY,
    request_id uuid NOT NULL REFERENCES badge_requests(id) ON DELETE CASCADE,
    actor_id uuid,
    action varchar(40) NOT NULL,
    application_id uuid,
    recorded_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE candidates ADD COLUMN identity_grant uuid REFERENCES badge_requests(id) ON DELETE SET NULL;
CREATE INDEX candidate_identity_grant ON candidates(identity_grant) WHERE identity_grant IS NOT NULL;

-- Only this projection is used for displaying a badge. Pending DNS challenges last seven days.
CREATE VIEW current_badge_requests AS
SELECT b.*, u.full_name, u.email, c.name AS company_name, c.allowed_domain,
       CASE WHEN (b.state='APPROVED' AND b.expires_at <= now())
              OR (b.state='PENDING' AND b.submitted_at + interval '7 days' <= now())
            THEN 'EXPIRED' ELSE b.state END AS status
FROM badge_requests b JOIN users u ON u.id=b.applicant_id
LEFT JOIN companies c ON b.company_id=c.id
WHERE b.current_request;

-- Invalidation is permanent even if someone later restores the old name or address.
CREATE FUNCTION invalidate_badge() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    WITH changed AS (
        UPDATE badge_requests SET state='REVOKED', reason='Account details changed. Please request a fresh check.'
        WHERE current_request AND state IN ('APPROVED','PENDING')
          AND ((TG_TABLE_NAME='users' AND applicant_id=NEW.id)
            OR (TG_TABLE_NAME='companies' AND company_id=NEW.id))
        RETURNING id
    )
    INSERT INTO badge_events(request_id,action) SELECT id,'DETAILS_CHANGED' FROM changed;
    RETURN NEW;
END $$;
CREATE TRIGGER reset_company_badge AFTER UPDATE ON companies FOR EACH ROW
WHEN ((OLD.name,OLD.email,OLD.allowed_domain) IS DISTINCT FROM (NEW.name,NEW.email,NEW.allowed_domain))
EXECUTE FUNCTION invalidate_badge();
CREATE TRIGGER reset_person_badge AFTER UPDATE ON users FOR EACH ROW
WHEN ((OLD.full_name,OLD.email,OLD.email_verified,OLD.account_status,OLD.company_id,OLD.role)
  IS DISTINCT FROM (NEW.full_name,NEW.email,NEW.email_verified,NEW.account_status,NEW.company_id,NEW.role))
EXECUTE FUNCTION invalidate_badge();

CREATE FUNCTION detach_identity_grant() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.identity_grant := NULL;
    RETURN NEW;
END $$;
CREATE TRIGGER reset_application_grant BEFORE UPDATE ON candidates FOR EACH ROW
WHEN ((OLD.email,OLD.full_name,OLD.hiring_drive_id) IS DISTINCT FROM (NEW.email,NEW.full_name,NEW.hiring_drive_id))
EXECUTE FUNCTION detach_identity_grant();
