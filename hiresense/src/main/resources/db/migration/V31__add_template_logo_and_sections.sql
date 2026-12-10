-- V31: Add company logo support to document templates and issued documents

ALTER TABLE document_templates
    ADD COLUMN IF NOT EXISTS logo_data TEXT;

ALTER TABLE candidate_documents
    ADD COLUMN IF NOT EXISTS logo_data TEXT;
