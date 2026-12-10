-- V32: Add visual canvas layout_json to document_templates and candidate_documents

ALTER TABLE document_templates
    ADD COLUMN IF NOT EXISTS layout_json TEXT;

ALTER TABLE candidate_documents
    ADD COLUMN IF NOT EXISTS layout_json TEXT;
