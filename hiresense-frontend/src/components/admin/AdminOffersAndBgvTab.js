import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CardHeader, Chip, CircularProgress,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider, Grid, MenuItem,
  Stack, Step, StepLabel, Stepper, TextField, Typography,
} from '@mui/material';
import {
  Add, AutoAwesome, CheckCircle, Download, Draw, VerifiedUser, WarningAmber,
} from '@mui/icons-material';
import { SignaturePad, ConfirmActionDialog } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { getAuthorizedSignatories } from '../../api/rbacApi';
import {
  getDocumentTemplates,
  getAdminCandidateDocuments,
  generateAiDocumentDraft,
  createCandidateDocument,
  companySignAndSendDocument,
  downloadAdminDocumentPdf,
} from '../../api/documentApi';
import {
  initiateAdminBgv,
  getAdminBgvCase,
  reviewAdminBgvCheck,
} from '../../api/bgvApi';

const DOC_STATUS_COLOR = {
  DRAFT: 'default',
  COMPANY_SIGNED: 'info',
  SENT_TO_CANDIDATE: 'warning',
  COMPLETED: 'success',
  DECLINED: 'error',
  EXPIRED: 'error',
};

const BGV_STATUS_COLOR = {
  NOT_STARTED: 'default',
  AWAITING_CANDIDATE: 'warning',
  IN_REVIEW: 'info',
  VERIFIED: 'success',
  DISCREPANCY_FOUND: 'warning',
  DISCREPANCY: 'warning',
  FAILED: 'error',
  PENDING: 'default',
  SUBMITTED: 'info',
};

const DOC_STEPS = ['Template & Terms', 'AI Draft & Review', 'Company Sign & Send'];

function AdminOffersAndBgvTab({ hiringDriveId, candidateId, candidateName }) {
  const { user, hasPermission } = useAuth();
  const canSign = hasPermission('DOCUMENTS_SIGN');
  const [templates, setTemplates] = useState([]);
  const [signatories, setSignatories] = useState([]);
  const [designatedSignerId, setDesignatedSignerId] = useState('');
  const [documents, setDocuments] = useState([]);
  const [bgvCase, setBgvCase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Document builder modal state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [docType, setDocType] = useState('OFFER_LETTER');
  const [docTitle, setDocTitle] = useState('Offer Letter');
  const [terms, setTerms] = useState({
    roleTitle: '',
    compensationCtc: '',
    joiningDate: '',
    workLocation: '',
    reportingManager: '',
    probationMonths: '6',
    offerExpiryDate: '',
  });
  const [customInstructions, setCustomInstructions] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);

  // Company signature state
  const [signTargetDoc, setSignTargetDoc] = useState(null);
  const [signatureData, setSignatureData] = useState('');

  // BGV review state
  const [bgvBusy, setBgvBusy] = useState(false);
  const [reviewDialog, setReviewDialog] = useState({ open: false, check: null, status: 'VERIFIED', notes: '' });
  const [confirmBgvWarnOpen, setConfirmBgvWarnOpen] = useState(false);

  const loadAll = useCallback(async () => {
    if (!hiringDriveId || !candidateId) return;
    setLoading(true);
    try {
      const [tplRes, docsRes, bgvRes, sigRes] = await Promise.all([
        getDocumentTemplates().catch(() => ({ data: [] })),
        getAdminCandidateDocuments(hiringDriveId, candidateId).catch(() => ({ data: [] })),
        getAdminBgvCase(hiringDriveId, candidateId).catch(() => ({ data: null })),
        getAuthorizedSignatories().catch(() => ({ data: [] })),
      ]);
      setSignatories(sigRes.data || []);
      setTemplates(tplRes.data || []);
      setDocuments(docsRes.data || []);
      setBgvCase(bgvRes.data || null);
    } finally {
      setLoading(false);
    }
  }, [hiringDriveId, candidateId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openNewBuilder = () => {
    const firstTpl = templates[0];
    setSelectedTemplateId(firstTpl?.id || '');
    setDocType(firstTpl?.docType || 'OFFER_LETTER');
    setDocTitle(firstTpl?.name || 'Offer Letter');
    setBodyText(firstTpl?.bodyText || '');
    setCustomInstructions('');
    setSignatureData('');
    setActiveStep(0);
    setBuilderOpen(true);
  };

  const handleSelectTemplate = (tplId) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (tpl) {
      setDocType(tpl.docType);
      setDocTitle(tpl.name);
      setBodyText(tpl.bodyText || '');
    }
  };

  const handleAiDraft = async () => {
    setDrafting(true);
    setError('');
    try {
      const res = await generateAiDocumentDraft(hiringDriveId, candidateId, {
        templateId: selectedTemplateId || null,
        docType,
        terms,
        customInstructions,
      });
      setBodyText(res.data?.bodyText || '');
      setActiveStep(1);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to generate AI draft.');
    } finally {
      setDrafting(false);
    }
  };

  const handleSaveDraftOnly = async () => {
    setSavingDoc(true);
    setError('');
    try {
      await createCandidateDocument(hiringDriveId, candidateId, {
        templateId: selectedTemplateId || null,
        docType,
        title: docTitle,
        bodyText,
        terms,
        designatedSignerId: designatedSignerId || null,
      });
      setSuccess('Document saved as draft.');
      setBuilderOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to save document.');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleCreateAndSend = async () => {
    if (!signatureData) {
      setError('Please draw or type your signature before sending.');
      return;
    }
    setSavingDoc(true);
    setError('');
    try {
      let targetId = signTargetDoc?.id;
      if (!targetId) {
        const created = await createCandidateDocument(hiringDriveId, candidateId, {
          templateId: selectedTemplateId || null,
          docType,
          title: docTitle,
          bodyText,
          terms,
          designatedSignerId: designatedSignerId || null,
        });
        targetId = created.data.id;
      }
      await companySignAndSendDocument(hiringDriveId, targetId, {
        signatureData,
      });
      setSuccess(`Signed and sent "${docTitle}" to ${candidateName}.`);
      setBuilderOpen(false);
      setSignTargetDoc(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to sign and send document.');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleDownloadPdf = async (doc) => {
    try {
      const res = await downloadAdminDocumentPdf(hiringDriveId, doc.id);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Failed to download PDF.');
    }
  };

  const handleInitiateBgv = async () => {
    setBgvBusy(true);
    setError('');
    try {
      const res = await initiateAdminBgv(hiringDriveId, candidateId, true);
      setBgvCase(res.data);
      setSuccess('Background Verification (BGV) initiated and candidate notified.');
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to initiate BGV.');
    } finally {
      setBgvBusy(false);
    }
  };

  const handleSubmitBgvReview = async () => {
    if (!reviewDialog.check) return;
    setBgvBusy(true);
    setError('');
    try {
      const res = await reviewAdminBgvCheck(hiringDriveId, reviewDialog.check.id, {
        status: reviewDialog.status,
        reviewerNotes: reviewDialog.notes,
      });
      setBgvCase(res.data);
      setReviewDialog({ open: false, check: null, status: 'VERIFIED', notes: '' });
      setSuccess('BGV check updated.');
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Failed to update BGV check.');
    } finally {
      setBgvBusy(false);
    }
  };

  if (!hiringDriveId) {
    return (
      <Alert severity="info">
        Open this candidate from a hiring drive to manage offers, documents, and background verification.
      </Alert>
    );
  }

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>;
  }

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess('')}>{success}</Alert>}

      {/* ── Offers & Hiring Documents ── */}
      <Card variant="outlined">
        <CardHeader
          title="Offers, Joining Letters & Onboarding Documents"
          subheader="Create from predefined templates with AI drafting, sign as company signatory, and collect candidate e-signature."
          titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
          action={
            <Button size="small" variant="contained" startIcon={<Add />} onClick={openNewBuilder}>
              Issue Document
            </Button>
          }
        />
        <Divider />
        <CardContent>
          {documents.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No documents issued yet. Click &ldquo;Issue Document&rdquo; to draft an Offer Letter, Joining Letter, or NDA.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {documents.map((doc) => (
                <Box
                  key={doc.id}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid #e4e4e7',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1.5,
                  }}
                >
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography fontWeight={600} variant="body2">{doc.title}</Typography>
                      <Chip label={doc.status.replace(/_/g, ' ')} size="small" color={DOC_STATUS_COLOR[doc.status] || 'default'} />
                    </Box>
                    {doc.signatures?.length > 0 && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                        Signatures: {doc.signatures.map((s) => `${s.signerRole}: ${s.signerName}`).join(' · ')}
                      </Typography>
                    )}
                    {doc.declineReason && (
                      <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                        Decline reason: {doc.declineReason}
                      </Typography>
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {doc.status === 'DRAFT' && (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<Draw fontSize="small" />}
                        disabled={!canSign || (doc.designatedSignerId && doc.designatedSignerId !== user?.id)}
                        onClick={() => {
                          setSignTargetDoc(doc);
                          setDocTitle(doc.title);
                          setBodyText(doc.bodyText);
                          setActiveStep(2);
                          setBuilderOpen(true);
                        }}
                      >
                        {doc.designatedSignerId && doc.designatedSignerId !== user?.id
                          ? `Awaiting ${doc.designatedSignerName}`
                          : canSign
                          ? 'Sign & Send'
                          : 'Sign (No Permission)'}
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Download fontSize="small" />}
                      onClick={() => handleDownloadPdf(doc)}
                    >
                      PDF
                    </Button>
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* ── Background Verification (BGV) ── */}
      <Card variant="outlined">
        <CardHeader
          title="Background Verification (BGV)"
          subheader="Track identity, academic, employment, and address verification checks before joining."
          titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
          action={
            bgvCase ? (
              <Chip
                label={bgvCase.status.replace(/_/g, ' ')}
                color={BGV_STATUS_COLOR[bgvCase.status] || 'default'}
                size="small"
                sx={{ mr: 1, mt: 0.5 }}
              />
            ) : (
              <Button
                size="small"
                variant="outlined"
                startIcon={<VerifiedUser fontSize="small" />}
                disabled={bgvBusy}
                onClick={handleInitiateBgv}
              >
                {bgvBusy ? 'Starting...' : 'Initiate BGV'}
              </Button>
            )
          }
        />
        <Divider />
        <CardContent>
          {!bgvCase ? (
            <Typography variant="body2" color="text.secondary">
              BGV starts automatically when the candidate signs an Offer/Joining Letter, or you can initiate it manually above.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {bgvCase.checks?.map((ch) => (
                <Box
                  key={ch.id}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    border: '1px solid #e4e4e7',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 220 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" fontWeight={600}>{ch.label}</Typography>
                      <Chip label={ch.status} size="small" color={BGV_STATUS_COLOR[ch.status] || 'default'} />
                    </Box>
                    {ch.candidateNotes && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                        Candidate note: {ch.candidateNotes}
                      </Typography>
                    )}
                    {ch.reviewerNotes && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        HR review: {ch.reviewerNotes}
                      </Typography>
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    {ch.evidenceUrl && (
                      <Button
                        size="small"
                        variant="outlined"
                        href={ch.evidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View Proof
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="contained"
                      color="primary"
                      startIcon={ch.status === 'VERIFIED' ? <CheckCircle fontSize="small" /> : <WarningAmber fontSize="small" />}
                      onClick={() => setReviewDialog({
                        open: true,
                        check: ch,
                        status: ch.status === 'PENDING' || ch.status === 'SUBMITTED' ? 'VERIFIED' : ch.status,
                        notes: ch.reviewerNotes || '',
                      })}
                    >
                      Review
                    </Button>
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* 3-Step Document Builder Dialog */}
      <Dialog
        open={builderOpen}
        onClose={() => !savingDoc && setBuilderOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Issue Document — {candidateName}</DialogTitle>
        <DialogContent dividers>
          <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
            {DOC_STEPS.map((label) => (
              <Step key={label}><StepLabel>{label}</StepLabel></Step>
            ))}
          </Stepper>

          {activeStep === 0 && (
            <Stack spacing={2}>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    select
                    label="Template"
                    size="small"
                    fullWidth
                    value={selectedTemplateId}
                    onChange={(e) => handleSelectTemplate(e.target.value)}
                  >
                    {templates.map((t) => (
                      <MenuItem key={t.id} value={t.id}>
                        {t.name} ({t.docType.replace(/_/g, ' ')})
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Document Title"
                    size="small"
                    fullWidth
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Role / Designation"
                    size="small"
                    fullWidth
                    value={terms.roleTitle}
                    onChange={(e) => setTerms((p) => ({ ...p, roleTitle: e.target.value }))}
                    placeholder="e.g. Associate Software Engineer"
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Compensation (CTC / Stipend)"
                    size="small"
                    fullWidth
                    value={terms.compensationCtc}
                    onChange={(e) => setTerms((p) => ({ ...p, compensationCtc: e.target.value }))}
                    placeholder="e.g. INR 8,50,000 per annum"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    label="Joining Date"
                    size="small"
                    fullWidth
                    value={terms.joiningDate}
                    onChange={(e) => setTerms((p) => ({ ...p, joiningDate: e.target.value }))}
                    placeholder="e.g. 15 Jan 2027"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    label="Work Location"
                    size="small"
                    fullWidth
                    value={terms.workLocation}
                    onChange={(e) => setTerms((p) => ({ ...p, workLocation: e.target.value }))}
                    placeholder="e.g. Pune (Hybrid)"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <TextField
                    label="Reporting Manager"
                    size="small"
                    fullWidth
                    value={terms.reportingManager}
                    onChange={(e) => setTerms((p) => ({ ...p, reportingManager: e.target.value }))}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Probation (Months)"
                    size="small"
                    fullWidth
                    value={terms.probationMonths}
                    onChange={(e) => setTerms((p) => ({ ...p, probationMonths: e.target.value }))}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    label="Offer Acceptance Deadline"
                    size="small"
                    fullWidth
                    value={terms.offerExpiryDate}
                    onChange={(e) => setTerms((p) => ({ ...p, offerExpiryDate: e.target.value }))}
                    placeholder="e.g. 20 Dec 2026"
                  />
                </Grid>
              </Grid>
              <TextField
                select
                label="Designate Specific Signatory (Optional — for Drafts)"
                size="small"
                fullWidth
                value={designatedSignerId}
                onChange={(e) => setDesignatedSignerId(e.target.value)}
                helperText="Only this authorized member (e.g. CEO / HR Head) will be allowed to sign"
              >
                <MenuItem value="">Any Authorized Signatory</MenuItem>
                {signatories.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.fullName} ({s.jobTitle || s.customRoleName || s.baseRole})
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Custom Clauses / Instructions for AI (Optional)"
                size="small"
                fullWidth
                multiline
                rows={2}
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                placeholder="e.g. Include a INR 50,000 joining bonus with 12-month clawback and 60-day notice period."
              />
            </Stack>
          )}

          {activeStep === 1 && (
            <Stack spacing={2}>
              <TextField
                label="Document Title"
                size="small"
                fullWidth
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
              />
              <TextField
                label="Letter Content (Editable before signing)"
                fullWidth
                multiline
                rows={12}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
              />
            </Stack>
          )}

          {activeStep === 2 && (
            <Stack spacing={2}>
              {!canSign ? (
                <Alert severity="warning">
                  Your role does not have <b>DOCUMENTS_SIGN</b> permission. You can save this document as a Draft for an authorized signatory (e.g. CEO or HR Head) to sign.
                </Alert>
              ) : (
                <>
                  <Alert severity="info">
                    Signing as verified identity: <b>{user?.fullName}</b> ({user?.jobTitle || user?.customRoleName || 'Authorized Signatory'} · {user?.email}).
                    Signing locks the document with a SHA-256 hash and emails <b>{candidateName}</b>.
                  </Alert>
                  <SignaturePad value={signatureData} onChange={setSignatureData} defaultTypedName={user?.fullName || ''} />
                </>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
          <Button onClick={() => setBuilderOpen(false)} disabled={savingDoc}>Cancel</Button>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {activeStep === 0 && (
              <>
                <Button variant="outlined" onClick={() => setActiveStep(1)}>
                  Edit Manually
                </Button>
                <Button
                  variant="contained"
                  startIcon={<AutoAwesome />}
                  disabled={drafting}
                  onClick={handleAiDraft}
                >
                  {drafting ? 'Drafting with AI...' : 'Draft with AI'}
                </Button>
              </>
            )}
            {activeStep === 1 && (
              <>
                <Button onClick={() => setActiveStep(0)}>Back</Button>
                <Button variant="outlined" onClick={handleSaveDraftOnly} disabled={savingDoc}>
                  Save Draft
                </Button>
                <Button variant="contained" onClick={() => setActiveStep(2)}>
                  Next: Sign &amp; Send
                </Button>
              </>
            )}
            {activeStep === 2 && (
              <>
                {!signTargetDoc && <Button onClick={() => setActiveStep(1)}>Back</Button>}
                <Button variant="contained" disabled={savingDoc || !signatureData} onClick={handleCreateAndSend}>
                  {savingDoc ? 'Signing & Sending...' : 'Sign & Send to Candidate'}
                </Button>
              </>
            )}
          </Box>
        </DialogActions>
      </Dialog>

      {/* BGV Review Dialog */}
      <Dialog
        open={reviewDialog.open}
        onClose={() => setReviewDialog({ open: false, check: null, status: 'VERIFIED', notes: '' })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Review BGV Check</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" fontWeight={600}>{reviewDialog.check?.label}</Typography>
            <TextField
              select
              label="Verification Status"
              size="small"
              fullWidth
              value={reviewDialog.status}
              onChange={(e) => setReviewDialog((p) => ({ ...p, status: e.target.value }))}
            >
              <MenuItem value="IN_REVIEW">In Review</MenuItem>
              <MenuItem value="VERIFIED">Verified</MenuItem>
              <MenuItem value="DISCREPANCY">Discrepancy Found</MenuItem>
              <MenuItem value="FAILED">Failed</MenuItem>
            </TextField>
            <TextField
              label="Reviewer Notes"
              size="small"
              fullWidth
              multiline
              rows={2}
              value={reviewDialog.notes}
              onChange={(e) => setReviewDialog((p) => ({ ...p, notes: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setReviewDialog({ open: false, check: null, status: 'VERIFIED', notes: '' })}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={bgvBusy}
            onClick={() => {
              if (reviewDialog.status === 'FAILED' || reviewDialog.status === 'DISCREPANCY') {
                setConfirmBgvWarnOpen(true);
              } else {
                handleSubmitBgvReview();
              }
            }}
          >
            Save Review
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmActionDialog
        open={confirmBgvWarnOpen}
        title="Confirm Adverse BGV Finding"
        severity="error"
        confirmColor="error"
        confirmLabel={`Mark ${reviewDialog.status}`}
        loading={bgvBusy}
        message={`Marking "${reviewDialog.check?.label}" as ${reviewDialog.status} will flag ${candidateName}'s BGV case. Please confirm this verification outcome.`}
        onConfirm={() => {
          setConfirmBgvWarnOpen(false);
          handleSubmitBgvReview();
        }}
        onClose={() => setConfirmBgvWarnOpen(false)}
      />
    </Stack>
  );
}

export default AdminOffersAndBgvTab;
