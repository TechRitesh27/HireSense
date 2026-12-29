import { friendlyError } from '../../utils/friendlyError';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, CardHeader, Chip,
  Dialog, DialogActions, DialogContent, DialogTitle, Divider, Stack, TextField, Typography,
} from '@mui/material';
import { Download, Draw, UploadFile, VerifiedUser } from '@mui/icons-material';
import { SignaturePad, PageLoader } from '../ui';
import {
  getMyCandidateDocuments,
  candidateSignDocument,
  candidateDeclineDocument,
  downloadCandidateDocumentPdf,
} from '../../api/documentApi';
import { getMyBgvCases, submitCandidateBgvCheck } from '../../api/bgvApi';

const DOC_STATUS_COLOR = {
  SENT_TO_CANDIDATE: 'warning',
  COMPLETED: 'success',
  DECLINED: 'error',
  EXPIRED: 'error',
};

const BGV_COLOR = {
  AWAITING_CANDIDATE: 'warning',
  IN_REVIEW: 'info',
  VERIFIED: 'success',
  DISCREPANCY_FOUND: 'warning',
  DISCREPANCY: 'warning',
  FAILED: 'error',
  PENDING: 'default',
  SUBMITTED: 'info',
};

function CandidateOffersAndBgvSection() {
  const [documents, setDocuments] = useState([]);
  const [bgvCases, setBgvCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Sign dialog
  const [signDoc, setSignDoc] = useState(null);
  const [signerName, setSignerName] = useState('');
  const [signatureData, setSignatureData] = useState('');
  const [declineReason, setDeclineReason] = useState('');
  const [declineMode, setDeclineMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // BGV upload state
  const [uploadingCheckId, setUploadingCheckId] = useState(null);
  const [checkNotes, setCheckNotes] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [docsRes, bgvRes] = await Promise.allSettled([getMyCandidateDocuments(), getMyBgvCases()]);
      setDocuments(docsRes.status === 'fulfilled' ? docsRes.value.data || [] : null);
      setBgvCases(bgvRes.status === 'fulfilled' ? bgvRes.value.data || [] : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSign = async () => {
    if (!signDoc || !signatureData) return;
    setSubmitting(true);
    setError('');
    try {
      await candidateSignDocument(signDoc.id, { signerName, signatureData });
      setSuccess(`Signed "${signDoc.title}" successfully. Check below for any documents the hiring team needs.`);
      setSignDoc(null);
      setSignatureData('');
      await loadData();
    } catch (err) {
      setError(friendlyError(err, 'Failed to sign document.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (!signDoc) return;
    setSubmitting(true);
    setError('');
    try {
      await candidateDeclineDocument(signDoc.id, declineReason);
      setSuccess(`Declined "${signDoc.title}".`);
      setSignDoc(null);
      setDeclineMode(false);
      setDeclineReason('');
      await loadData();
    } catch (err) {
      setError(friendlyError(err, 'Failed to decline document.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (doc) => {
    try {
      const res = await downloadCandidateDocumentPdf(doc.id);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Failed to download PDF.');
    }
  };

  const handleBgvFileUpload = async (checkId, file) => {
    if (!file) return;
    setUploadingCheckId(checkId);
    setError('');
    try {
      await submitCandidateBgvCheck(checkId, file, checkNotes[checkId] || '');
      setSuccess(`Uploaded "${file.name}" for verification.`);
      await loadData();
    } catch (err) {
      setError(friendlyError(err, 'Upload failed.'));
    } finally {
      setUploadingCheckId(null);
    }
  };

  if (loading) {
    return <PageLoader variant="list" message="Loading offers & background verification..." />;
  }

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess('')}>{success}</Alert>}

      {/* Offers & Documents */}
      <Card variant="outlined">
        <CardHeader
          title="Your offers and documents"
          subheader="Review, sign or download letters from the hiring team."
          titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
        />
        <Divider />
        <CardContent>
          {documents === null ? <Alert severity="error" action={<Button onClick={loadData}>Try again</Button>}>We could not load your documents.</Alert> : documents.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Your offers and letters will appear here.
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
                    <Typography variant="caption" color="text.secondary">{doc.companyName} · {doc.hiringDriveTitle}</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography fontWeight={600} variant="body2">{doc.title}</Typography>
                      <Chip label={doc.status?.replace(/_/g, ' ').toLowerCase()} size="small" color={DOC_STATUS_COLOR[doc.status] || 'default'} />
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    {doc.status === 'SENT_TO_CANDIDATE' && (
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<Draw fontSize="small" />}
                        onClick={() => {
                          setSignDoc(doc);
                          setSignerName(doc.candidateName || '');
                          setSignatureData('');
                          setDeclineMode(false);
                        }}
                      >
                        Review &amp; Sign
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Download fontSize="small" />}
                      onClick={() => handleDownloadPdf(doc)}
                    >
                      Download PDF
                    </Button>
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* Background Verification */}
      <Card variant="outlined">
        <CardHeader
          title="Background checks"
          subheader="Upload the requested PDF or DOCX files, up to 5 MB each. The hiring team will review them."
          titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
          avatar={<VerifiedUser color="primary" />}
        />
        <Divider />
        <CardContent>
          {bgvCases === null ? <Alert severity="error" action={<Button onClick={loadData}>Try again</Button>}>We could not load your background checks.</Alert> : bgvCases.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No documents requested yet. Check here for updates from the hiring team.
            </Typography>
          ) : (
            <Stack spacing={2.5}>
              {bgvCases.map((c) => (
                <Box key={c.id} sx={{ p: 2, borderRadius: 2, border: '1px solid #e4e4e7' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                    <Typography fontWeight={600} variant="body2">
                      {c.companyName} — {c.hiringDriveTitle}
                    </Typography>
                    <Chip label={c.status?.replace(/_/g, ' ').toLowerCase()} size="small" color={BGV_COLOR[c.status] || 'default'} />
                  </Box>
                  <Stack spacing={1.5}>
                    {c.checks?.map((ch) => (
                      <Box
                        key={ch.id}
                        sx={{
                          p: 1.5,
                          borderRadius: 1.5,
                          bgcolor: '#fafafa',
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
                            <Typography variant="body2" fontWeight={500}>{ch.label}</Typography>
                            <Chip label={ch.status?.replace(/_/g, ' ').toLowerCase()} size="small" color={BGV_COLOR[ch.status] || 'default'} />
                          </Box>
                          {ch.reviewerNotes && (
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                              HR Note: {ch.reviewerNotes}
                            </Typography>
                          )}
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          {['PENDING','DISCREPANCY'].includes(ch.status) && (
                            <>
                              <TextField
                                size="small"
                                placeholder="Notes / HR contact (optional)"
                                value={checkNotes[ch.id] || ''}
                                onChange={(e) => setCheckNotes((p) => ({ ...p, [ch.id]: e.target.value }))}
                                sx={{ width: 200 }}
                              />
                              <Button
                                component="label"
                                size="small"
                                variant="outlined"
                                startIcon={<UploadFile fontSize="small" />}
                                disabled={uploadingCheckId === ch.id}
                              >
                                {uploadingCheckId === ch.id ? 'Uploading...' : ch.evidenceUrl ? 'Re-upload' : 'Upload PDF/DOCX'}
                                <input
                                  type="file"
                                  hidden
                                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleBgvFileUpload(ch.id, file);
                                    e.target.value = '';
                                  }}
                                />
                              </Button>
                            </>
                          )}
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* Review & Sign Dialog */}
      <Dialog open={Boolean(signDoc)} onClose={() => !submitting && setSignDoc(null)} maxWidth="md" fullWidth>
        <DialogTitle>{signDoc?.title} — {signDoc?.companyName}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: '#fafafa', border: '1px solid #e4e4e7', maxHeight: 280, overflowY: 'auto' }}>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
                {signDoc?.bodyText}
              </Typography>
            </Box>

            {declineMode ? (
              <TextField
                label="Reason for Declining (Optional)"
                fullWidth
                multiline
                rows={2}
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
              />
            ) : (
              <>
                <TextField
                  label="Your Full Name"
                  size="small"
                  fullWidth
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                />
                <SignaturePad value={signatureData} onChange={setSignatureData} defaultTypedName={signerName} />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
          <Button
            color="error"
            onClick={() => setDeclineMode((v) => !v)}
            disabled={submitting}
          >
            {declineMode ? 'Back to Sign' : 'Decline Offer'}
          </Button>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={() => setSignDoc(null)} disabled={submitting}>Cancel</Button>
            {declineMode ? (
              <Button variant="contained" color="error" disabled={submitting} onClick={handleDecline}>
                {submitting ? 'Declining...' : 'Confirm Decline'}
              </Button>
            ) : (
              <Button variant="contained" disabled={submitting || !signatureData} onClick={handleSign}>
                {submitting ? 'Signing...' : 'Accept & Sign'}
              </Button>
            )}
          </Box>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

export default CandidateOffersAndBgvSection;
