CREATE TABLE verification_files (
    check_id UUID PRIMARY KEY REFERENCES bgv_checks(id) ON DELETE CASCADE,
    extension VARCHAR(4) NOT NULL CHECK (extension IN ('pdf','docx')),
    content BYTEA NOT NULL
);
