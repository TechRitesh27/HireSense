# Company and candidate verification

## Using the verification workflow

Deploy the backend and client together. Flyway V44 adds request history, event records, application sharing and invalidation rules. There is no automatic approval for existing accounts. Configure the existing email queue and app.frontend.url before inviting reviewers. No provider keys are required.

| Who | Where | Action |
| --- | --- | --- |
| Company admin with Team management | Organization > Company verification | Confirm the account email, supply the legal name, jurisdiction and business reference, then consent to review. |
| Candidate | Profile > Identity verification | Request a live identity check. Sharing stays off until explicitly enabled for an application. |
| Super Admin | Verification reviews | Search and filter requests, review each claim, approve, ask for changes or decline. Use the Approved filter to revoke a badge. |
| Super Admin | Verification reviews > Manage appeal reviewers | Invite an independent staff member using a dedicated email address. Remove access here when their assignment ends. |
| Appeal reviewer | Sign in > Appeal reviews | Use the invitation to set a password. Reviewers can see pending appeals across the platform. The person who made a decision cannot approve their own appeal. |

The system queues a reviewer invitation only when an administrator chooses Send invitation. Applicant contact, scheduling, external checks and any follow-up are manual. Applicants can refresh their verification panel to see decisions and correction instructions. Staff should use the platform's official contact channel.

### Company checks

1. Confirm that the business registration in an independent registry matches the operating name on the jobs.
2. Check the applicant's authority with a contact obtained independently from the business. Alternatively, check the exact DNS TXT record shown in the review and confirm the representative's authority. A unique TXT challenge is available when the company has a configured domain. The reviewer checks it manually. An allowed email domain alone never qualifies.
3. Select the method, confirm both checks and save the decision. Approved company badges appear on the job board, application form, candidate job search and application cards. Open a badge to see its scope and validity. The badge covers the company alone.

### Candidate checks

1. Arrange a live meeting using the confirmed email. Compare the account name and the person present with current photo ID. Allow unrelated details to be covered. Do not record the meeting, request an ID copy or enter document numbers in notes.
2. Enter the expiry date and confirm the name and photo checks. This workflow stores the result and validity dates without an ID upload. It does not automatically verify education, employers, skills or application documents.
3. Candidates can share the result when applying with their verified name. Only the corresponding application's hiring team sees the badge in candidate details. The candidate can stop sharing on a single application or withdraw entirely from Profile. A replacement badge requires fresh consent to share.

### Lifecycle and operations

- Pending requests and DNS challenges expire after seven days. Approved checks last up to one year. Identity checks expire earlier if the document expires first. Dates use UTC.
- Request changes when information is missing. Give a clear reason without sensitive personal data. A resubmission after a decline or manual revocation goes to a different reviewer. Invite a trusted appeal reviewer before processing refusals on a single-admin installation.
- Changes to the verified name, email, account status, company association or company domain invalidate affected checks. Updating a submitted applicant's name, email or drive detaches the grant. Report ownership or authority changes to the platform team for manual revocation. New reads exclude expired, withdrawn and revoked badges. Refresh open pages to see later changes.
- The event table records consent, reviewer decisions, withdrawal, sharing and changes. Registration details, account references and reviewer reasons remain in the database. Set a retention and deletion policy before production rollout. Keep invitation messages and their tokens private.
- Business registry lookups, meetings and proof checks require trained staff. No automated registry, video, document authenticity or identity provider is connected.

## Other approaches

Automated mailbox and domain checks can reduce review effort but establish control only. At higher volume, an independent verification provider could check specific claims with separate consent and an appeal path. Keep hiring-drive document checks scoped to the requesting employer. Do not derive trust badges from AI scores or medals.
