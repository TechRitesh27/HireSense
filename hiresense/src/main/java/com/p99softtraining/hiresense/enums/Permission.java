package com.p99softtraining.hiresense.enums;

public enum Permission {
    DRIVES_VIEW("Hiring Drives", "View hiring drives and rounds"),
    DRIVES_MANAGE("Hiring Drives", "Create and edit hiring drives and rounds"),
    CANDIDATES_VIEW("Candidates", "View candidate profiles and resumes"),
    CANDIDATES_MANAGE("Candidates", "Add, import, reopen, and ATS-filter candidates"),
    RANKINGS_DECIDE("Rankings & Decisions", "Shortlist, select, and reject candidates"),
    DOCUMENTS_VIEW("Documents & E-Sign", "View Document Studio and issued letters"),
    DOCUMENTS_MANAGE("Documents & E-Sign", "Create templates, draft, and issue letters"),
    DOCUMENTS_SIGN("Documents & E-Sign", "Authorized signatory to e-sign company offers and letters"),
    BGV_VIEW("Background Verification", "View BGV cases and uploaded proofs"),
    BGV_MANAGE("Background Verification", "Initiate BGV and verify/flag checks"),
    INTERVIEW_CONDUCT("Interviews", "Conduct assigned interviews and submit evaluations"),
    TEAM_MANAGE("Team & RBAC", "Manage organization members, custom roles, and permissions"),
    BILLING_VIEW("Billing & Analytics", "View company billing, credits, and invoices");

    private final String category;
    private final String description;

    Permission(String category, String description) {
        this.category = category;
        this.description = description;
    }

    public String category() {
        return category;
    }

    public String description() {
        return description;
    }
}
