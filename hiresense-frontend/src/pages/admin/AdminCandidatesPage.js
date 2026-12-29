import VerificationRequests from '../../components/admin/VerificationRequests';
import { friendlyError } from '../../utils/friendlyError';
import useDirectory from '../../utils/useDirectory';
import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, Dialog,
  DialogTitle, DialogContent, DialogActions, TextField, Stack,
  CircularProgress, IconButton, Tooltip,
  Select, MenuItem, InputLabel, FormControl,
  Tabs, Tab, Collapse, Checkbox, FormControlLabel,
} from '@mui/material';
import {
  Add, Upload, Link as LinkIcon, FilterList, Visibility, Refresh, UploadFile, Restore,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { ToastBridge } from '../../context/ToastContext';
import { DriveNavHeader, PageLoader, DataPagination } from '../../components/ui';
import { createCandidate, recalculateAtsScores, uploadCandidatesExcel, importCandidatesFromUrl, bulkAtsFilter, reopenCandidate } from '../../api/candidateApi';
import { uploadPublicResume } from '../../api/publicApi';
import { getRounds } from '../../api/roundApi';
import { getCandidateWorkflowColor, getCandidateWorkflowHint, getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';

function AdminCandidatesPage() {
  const { hiringDriveId } = useParams();
  const navigate = useNavigate();

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState('manual'); // 'manual' | 'excel' | 'url'

  const [submitting, setSubmitting] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);

  // URL import
  const [importUrl, setImportUrl] = useState('');
  const [importUrlError, setImportUrlError] = useState('');

  // Rounds list for ATS filter
  const [rounds, setRounds] = useState([]);

  // ATS sort / filter / bulk shortlist (default sorted by ATS score High -> Low)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [atsSortDesc, setAtsSortDesc] = useState(true);
  const [minAtsFilter, setMinAtsFilter] = useState('');
  const [atsTopN, setAtsTopN] = useState('');
  const [atsRejectBelow, setAtsRejectBelow] = useState(false);
  const [atsTargetRoundId, setAtsTargetRoundId] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [notify, setNotify] = useState(false);
  const validMinimum = minAtsFilter === '' || (Number.isInteger(+minAtsFilter) && +minAtsFilter >= 0 && +minAtsFilter <= 100);
  const validLimit = !atsTopN || (Number.isInteger(+atsTopN) && +atsTopN > 0 && +atsTopN <= 2147483647);
  const [atsProcessing, setAtsProcessing] = useState(false);
  const [recalculatingAts, setRecalculatingAts] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [uploadedResumeName, setUploadedResumeName] = useState('');

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();

  const { items: candidates, total, loading, error: loadError, reload: fetchCandidates, pagination } =
    useDirectory('/hiring-drives/' + hiringDriveId + '/candidates/page', {
      q: searchQuery.trim(), status: statusFilter === 'ALL' ? undefined : statusFilter,
      minimum: validMinimum && minAtsFilter ? minAtsFilter : undefined, byMatch: atsSortDesc,
    });
  const [roundsFailed, setRoundsFailed] = useState(false);
  const [roundRetry, setRoundRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setRounds([]);
    setRoundsFailed(false);
    getRounds(hiringDriveId).then(({ data }) => {
      if (!active) return;
      setRounds(data);
      setAtsTargetRoundId(data[0]?.id || '');
    }).catch(() => { if (active) setRoundsFailed(true); });
    return () => { active = false; };
  }, [hiringDriveId, roundRetry]);

  const handleBulkAtsFilter = async () => {
    setAtsProcessing(true);
    setError('');
    setSuccess('');
    try {
      const res = await bulkAtsFilter(hiringDriveId, {
        minAtsScore: minAtsFilter !== '' ? Number(minAtsFilter) : null,
        topN: atsTopN !== '' ? Number(atsTopN) : null,
        targetRoundId: atsTargetRoundId || null,
        rejectBelow: atsRejectBelow,
        sendEmail: notify,
      });
      setSuccess(
        `Screening complete. ${res.data?.advancedCount ?? 0} advanced` +
        (atsRejectBelow ? `, ${res.data?.rejectedCount ?? 0} rejected.` : '.')
      );
      fetchCandidates();
    } catch (err) {
      setError(friendlyError(err, 'We could not finish screening. Refresh the list before trying again.'));
    } finally {
      setAtsProcessing(false);
      setReviewOpen(false);
      setNotify(false);
    }
  };

  const activeFilterCount = [
    statusFilter !== 'ALL',
    minAtsFilter !== '',
    atsTopN !== '',
  ].filter(Boolean).length;

  // Auto-refresh silently while any candidate resume is still analyzing in the background
  const hasAnalyzing = candidates.some(
    (c) => c.resumeUrl && c.jdMatchScore == null && !c.resumeProfileStatus
  );

  useEffect(() => {
    if (!hasAnalyzing) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      fetchCandidates();
      if (attempts >= 12) {
        clearInterval(timer);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [hasAnalyzing, fetchCandidates]);

  const handleAddCandidate = async (data) => {
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...data,
        graduationYear: data.graduationYear ? parseInt(data.graduationYear, 10) : null,
      };
      await createCandidate(hiringDriveId, payload);
      setSuccess('Candidate added successfully.');
      reset();
      setAddOpen(false);
      fetchCandidates();
    } catch (err) {
      setError(friendlyError(err, 'Failed to save candidate.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setError('');
    try {
      const res = await uploadPublicResume(file);
      setValue('resumeUrl', res.data.resumeUrl);
      setUploadedResumeName(res.data.fileName || file.name);
      setSuccess(`Uploaded "${res.data.fileName || file.name}". Click Save to attach it.`);
    } catch (err) {
      setError(friendlyError(err, 'Resume upload failed (PDF/DOCX up to 5MB).'));
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  };

  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenStatus, setReopenStatus] = useState('IMPORTED');
  const [reopenNotes, setReopenNotes] = useState('');

  const openReopenDialog = (c) => {
    setReopenTarget(c);
    setReopenStatus('IMPORTED');
    setReopenNotes('');
  };

  const handleConfirmReopen = async () => {
    if (!reopenTarget) return;
    setSubmitting(true);
    setError('');
    try {
      await reopenCandidate(hiringDriveId, reopenTarget.id, reopenStatus, reopenNotes);
      setSuccess(`Reopened candidate "${reopenTarget.fullName}" with status ${reopenStatus}.`);
      setReopenTarget(null);
      fetchCandidates();
    } catch (err) {
      setError(friendlyError(err, 'Failed to reopen candidate.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecalculateAts = async () => {
    setRecalculatingAts(true);
    setError('');
    setSuccess('');
    try {
      const res = await recalculateAtsScores(hiringDriveId);
      setSuccess(`Updating match scores for ${res.data?.queuedCount ?? 0} people with resumes. Refresh in a few seconds to see updated scores.`);
      setTimeout(() => fetchCandidates(), 3000);
    } catch (err) {
      setError(friendlyError(err, 'Failed to recalculate match scores.'));
    } finally {
      setRecalculatingAts(false);
    }
  };

  const handleImportResult = (data, label) => {
    const { successCount = 0, failedCount = 0, missingColumns = [], errors: rowErrors = [] } = data || {};
    setError('');
    setSuccess('');

    if (missingColumns.length > 0) {
      setError(`${label} failed — missing required column(s): ${missingColumns.join(', ')}.`);
      return;
    }

    if (successCount > 0) {
      setSuccess(`${label} complete — ${successCount} candidate(s) added.`);
    }

    if (failedCount > 0) {
      const duplicateCount = rowErrors.filter((e) =>
        (e.errorMessage || '').toLowerCase().includes('already exists')
      ).length;
      const otherErrors = rowErrors
        .filter((e) => !(e.errorMessage || '').toLowerCase().includes('already exists'))
        .slice(0, 3)
        .map((e) => `Row ${e.rowNumber}: ${e.errorMessage}`);

      const parts = [];
      if (duplicateCount > 0) {
        parts.push(`${duplicateCount} candidate(s) already exist in this hiring drive`);
      }
      if (otherErrors.length > 0) {
        parts.push(otherErrors.join(' | '));
      }
      if (parts.length === 0) {
        parts.push(`${failedCount} row(s) failed`);
      }
      setError(`${failedCount} candidate(s) skipped/failed: ${parts.join(' · ')}`);
    } else if (successCount === 0) {
      setError(`${label} complete — no candidates found in the sheet.`);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    setSubmitting(true);
    try {
      const res = await uploadCandidatesExcel(hiringDriveId, uploadFile);
      handleImportResult(res.data, 'Upload');
      setAddOpen(false);
      setUploadFile(null);
      fetchCandidates();
    } catch (err) {
      setError(friendlyError(err, 'Upload failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportFromUrl = async () => {
    if (!importUrl.trim()) {
      setImportUrlError('Please enter a URL.');
      return;
    }
    setSubmitting(true);
    setImportUrlError('');
    try {
      const res = await importCandidatesFromUrl(hiringDriveId, importUrl.trim());
      handleImportResult(res.data, 'Import');
      setAddOpen(false);
      setImportUrl('');
      fetchCandidates();
    } catch (err) {
      const msg = friendlyError(err, 'Import failed. Make sure the sheet is publicly accessible.');
      setImportUrlError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout>
      <DriveNavHeader hiringDriveId={hiringDriveId} activeTab="candidates" />

      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: { xs: 'wrap', sm: 'nowrap' }, gap: 1.5 }}>
        <Typography variant="h5" noWrap>Candidates</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', maxWidth: '100%' }}>
          <VerificationRequests drive={hiringDriveId} onSaved={message => { setSuccess(message); fetchCandidates(); }} />
          <Button
            variant={filtersOpen || activeFilterCount > 0 ? 'contained' : 'outlined'}
            color={filtersOpen || activeFilterCount > 0 ? 'secondary' : 'inherit'}
            startIcon={<FilterList />}
            onClick={() => setFiltersOpen((v) => !v)}
            sx={{ whiteSpace: 'nowrap' }}
          >
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters & screening'}
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => { reset({}); setAddMode('manual'); setImportUrlError(''); setAddOpen(true); }}
            sx={{ whiteSpace: 'nowrap' }}
          >
            Add Candidates
          </Button>
        </Box>
      </Box>

      <ToastBridge
        error={error}
        success={success}
        onClearError={() => setError('')}
        onClearSuccess={() => setSuccess('')}
      />

      {/* Collapsible Filters & ATS Screening Drawer */}
      <Stack direction="row" alignItems="center" gap={2} mb={2}>
        <TextField type="search" label="Search by name, email, company or skill" size="small"
          inputProps={{ maxLength: 120 }} fullWidth sx={{ maxWidth: 480 }} value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)} />
        {!loading && !loadError && <Typography variant="body2" role="status">{total} found</Typography>}
      </Stack>
      {roundsFailed && <Alert severity="warning" action={<Button onClick={() => setRoundRetry(v => v + 1)}>Try again</Button>}>
        We could not load the rounds. You can still search candidates.
      </Alert>}
      <Collapse in={filtersOpen}>
        <Paper variant="outlined" sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
          <TextField
            select
            label="Status"
            size="small"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="ALL">All Statuses</MenuItem>
            <MenuItem value="IMPORTED">Imported</MenuItem>
            <MenuItem value="ASSIGNED">Assigned</MenuItem>
            <MenuItem value="INTERVIEW_IN_PROGRESS">In Progress</MenuItem>
            <MenuItem value="INTERVIEW_COMPLETED">Completed</MenuItem>
            <MenuItem value="SELECTED">Selected</MenuItem>
            <MenuItem value="REJECTED">Rejected</MenuItem>
          </TextField>
          <Button
            size="small"
            variant={atsSortDesc ? 'contained' : 'outlined'}
            onClick={() => setAtsSortDesc((v) => !v)}
          >
            {atsSortDesc ? 'Match: High → Low' : 'Default Order'}
          </Button>
          <TextField
            label="Min. match (%)" error={!validMinimum} inputProps={{ min: 0, max: 100 }}
            type="number"
            size="small"
            value={minAtsFilter}
            onChange={(e) => { setMinAtsFilter(e.target.value); if (!(+e.target.value > 0)) setAtsRejectBelow(false); }}
            sx={{ width: 120 }}
          />
          <TextField
            label="Limit" error={!validLimit} inputProps={{ min: 1 }}
            type="number"
            size="small"
            value={atsTopN}
            onChange={(e) => setAtsTopN(e.target.value)}
            sx={{ width: 100 }}
          />
          {rounds.length > 0 && (
            <TextField
              select
              label="Move to round"
              size="small"
              value={atsTargetRoundId}
              onChange={(e) => setAtsTargetRoundId(e.target.value)}
              sx={{ minWidth: 180 }}
            >
              {rounds.map((r) => (
                <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>
              ))}
            </TextField>
          )}
          <Button
            size="small"
            variant={atsRejectBelow ? 'contained' : 'outlined'}
            color={atsRejectBelow ? 'error' : 'inherit'}
            aria-pressed={atsRejectBelow}
            disabled={!validMinimum || !(+minAtsFilter > 0)}
            onClick={() => setAtsRejectBelow((v) => !v)}
          >
            {atsRejectBelow ? 'Reject below minimum (on)' : 'Reject below minimum (off)'}
          </Button>
          <Button
            size="small"
            variant="contained"
            disabled={atsProcessing || roundsFailed || !atsTargetRoundId || !!loadError || loading || !validLimit || !validMinimum || Boolean(searchQuery.trim()) || statusFilter !== 'ALL'}
            onClick={() => setReviewOpen(true)}
          >
            {atsProcessing ? 'Applying...' : 'Review screening'}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Refresh fontSize="small" />}
            disabled={recalculatingAts}
            onClick={handleRecalculateAts}
          >
            {recalculatingAts ? 'Recalculating...' : 'Refresh scores'}
          </Button>
          {activeFilterCount > 0 && (
            <Button
              size="small"
              onClick={() => { setSearchQuery(''); setStatusFilter('ALL'); setMinAtsFilter(''); setAtsTopN(''); setAtsRejectBelow(false); }}
            >
              Clear
            </Button>
          )}
          {!rounds.length && !roundsFailed && <Typography variant="body2">Add a round before screening candidates.</Typography>}
          {(!validLimit || !validMinimum) && <Alert severity="warning">Enter a whole number from 0 to 100 for the match score and a positive whole number for the limit.</Alert>}
          {(searchQuery.trim() || statusFilter !== 'ALL') && (
            <Typography variant="body2" color="text.secondary" sx={{ width: '100%' }}>
              Clear the search and status filters to screen everyone in this drive.
            </Typography>
          )}
        </Paper>
      </Collapse>

      <Dialog open={reviewOpen} onClose={() => { if (!atsProcessing) { setReviewOpen(false); setNotify(false); } }} maxWidth="sm" fullWidth>
        <DialogTitle>Review screening for this drive</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography>This applies across all pages. Only new applicants with a resume score who have not started a round are eligible.</Typography>
            <Typography>Move {atsTopN ? 'the top ' + atsTopN + ' applicants, including ties,' : 'all eligible applicants'}
              {minAtsFilter ? ' with at least a ' + minAtsFilter + '% match' : ''} to {rounds.find(r => r.id === atsTargetRoundId)?.name}.</Typography>
            {atsRejectBelow ? <Alert severity="warning">Reject eligible applicants below {minAtsFilter}%. Anyone who meets the minimum but falls outside the limit stays open for review.</Alert> :
              <Typography>Keep all other applications open for review.</Typography>}
            <FormControlLabel label="Email candidates whose status changes" control={<Checkbox checked={notify} disabled={atsProcessing} onChange={e => setNotify(e.target.checked)} />} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={atsProcessing} onClick={() => { setReviewOpen(false); setNotify(false); }}>Cancel</Button>
          <Button variant="contained" disabled={atsProcessing} onClick={handleBulkAtsFilter}>{atsProcessing ? 'Saving...' : 'Confirm screening'}</Button>
        </DialogActions>
      </Dialog>
      {loadError ? (
        <Alert severity="error" action={<Button onClick={fetchCandidates}>Try again</Button>}>{loadError}</Alert>
      ) : loading ? (
        <PageLoader variant="table" message="Loading candidates..." />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.50' }}>
                <TableCell><b>Candidate</b></TableCell>
                <TableCell><b>Experience / Education</b></TableCell>
                <TableCell><b>Resume match</b></TableCell>
                <TableCell><b>Status</b></TableCell>
                <TableCell align="center"><b>Actions</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {candidates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No candidates match the current filter
                  </TableCell>
                </TableRow>
              ) : (
                candidates.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{c.fullName}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {c.email}{c.phone ? ` · ${c.phone}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {c.experienceType === 'EXPERIENCED' || c.currentCompany || c.experiences?.length > 0 ? (
                        <>
                          <Typography variant="body2">
                            {c.currentRole || 'Experienced'}{c.currentCompany ? ` @ ${c.currentCompany}` : ''}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {c.experienceYears != null ? `${c.experienceYears} yrs exp` : ''}
                            {c.collegeName ? ` · ${c.collegeName}` : ''}
                          </Typography>
                        </>
                      ) : (
                        <>
                          <Typography variant="body2">{c.collegeName || '—'}</Typography>
                          {(c.degree || c.branch || c.graduationYear) && (
                            <Typography variant="caption" color="text.secondary">
                              {[c.degree, c.branch, c.graduationYear].filter(Boolean).join(' · ')}
                            </Typography>
                          )}
                        </>
                      )}
                    </TableCell>
                    <TableCell>
                      {c.jdMatchScore != null ? (
                        <Chip
                          label={`${c.jdMatchScore}%`}
                          color={c.jdMatchScore >= 70 ? 'success' : c.jdMatchScore >= 40 ? 'warning' : 'error'}
                          size="small"
                        />
                      ) : c.resumeProfileStatus === 'FAILED' ? (
                        <Tooltip title="Could not download or read resume file. Click Open Details or check file permissions.">
                          <Chip label="Parse Failed" color="error" size="small" variant="outlined" />
                        </Tooltip>
                      ) : c.resumeProfileStatus === 'PARSED' ? (
                        <Tooltip title="Add required skills to this drive to see a match score.">
                          <Chip label="Parsed (No JD Skills)" color="info" size="small" variant="outlined" />
                        </Tooltip>
                      ) : c.resumeUrl ? (
                        <Chip label="Analyzing..." size="small" variant="outlined" />
                      ) : (
                        <Typography variant="caption" color="text.secondary">—</Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Chip label={getCandidateWorkflowLabel(c.status)} color={getCandidateWorkflowColor(c.status)} size="small" />
                        {c.verificationStatus && <Chip size="small" color={c.verificationStatus === 'VERIFIED' ? 'success' : 'default'}
                          label={'Documents / ' + c.verificationStatus.replaceAll('_',' ').toLowerCase()} />}
                        {c.currentRoundName && c.status !== 'REJECTED' && (
                          <Chip label={`Round: ${c.currentRoundName}`} size="small" color="info" variant="outlined" />
                        )}
                        {c.latestRoundScore != null && (
                          <Chip
                            label={`${c.latestRoundName || 'Round'} Score: ${Math.round(c.latestRoundScore)}%`}
                            size="small"
                            color={c.latestRoundScore >= 60 ? 'success' : 'warning'}
                            variant="outlined"
                          />
                        )}
                        {c.eliminatedRoundName && (
                          <Chip label={`Failed: ${c.eliminatedRoundName}`} size="small" color="error" variant="outlined" />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                        {getCandidateWorkflowHint(c.status)}
                      </Typography>
                    </TableCell>
                    <TableCell align="center">
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                        {c.status === 'REJECTED' && (
                          <Tooltip title="Reopen Rejected Candidate">
                            <IconButton size="small" color="warning" onClick={() => openReopenDialog(c)}>
                              <Restore fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Visibility fontSize="small" />}
                          onClick={() => navigate(`/admin/candidates/${c.id}`, {
                            state: { candidateName: c.fullName, hiringDriveId }
                          })}
                        >
                          View
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <DataPagination {...pagination}
          />
        </TableContainer>
      )}

      {/* Unified Add / Import Candidates Dialog */}
      <Dialog
        open={addOpen}
        onClose={() => { setAddOpen(false); reset({}); setUploadFile(null); setImportUrlError(''); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ pb: 1 }}>Add Candidates</DialogTitle>
        <Tabs
            value={addMode}
            onChange={(_, v) => setAddMode(v)}
            sx={{ px: 3, borderBottom: '1px solid #e4e4e7' }}
          >
            <Tab value="manual" label="Manual Entry" />
            <Tab value="excel" label="Upload Excel" icon={<Upload fontSize="small" />} iconPosition="start" />
            <Tab value="url" label="Import from URL" icon={<LinkIcon fontSize="small" />} iconPosition="start" />
        </Tabs>

        <DialogContent>
          {addMode === 'manual' ? (
            <Stack spacing={2} sx={{ mt: 1 }}>
              {[
                { name: 'fullName', label: 'Full Name', required: true },
                { name: 'email', label: 'Email', type: 'email', required: true },
                { name: 'phone', label: 'Phone', required: true },
                { name: 'collegeName', label: 'College Name', required: false },
                { name: 'degree', label: 'Degree', required: false },
                { name: 'branch', label: 'Branch', required: false },
                { name: 'graduationYear', label: 'Graduation Year', type: 'number', required: false },
                { name: 'resumeUrl', label: 'Resume URL (or upload file below)', required: false },
              ].map((field) => (
                <TextField
                  key={field.name}
                  label={field.label}
                  type={field.type || 'text'}
                  fullWidth
                  size="small"
                  InputLabelProps={field.name === 'resumeUrl' ? { shrink: true } : undefined}
                  {...register(field.name, field.required ? { required: `${field.label} is required` } : {})}
                  error={Boolean(errors[field.name])}
                  helperText={errors[field.name]?.message}
                />
              ))}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Button
                  component="label"
                  size="small"
                  variant="outlined"
                  startIcon={<UploadFile fontSize="small" />}
                  disabled={uploadingResume}
                >
                  {uploadingResume ? 'Uploading...' : 'Upload PDF / DOCX Resume'}
                  <input
                    type="file"
                    hidden
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleAdminResumeUpload}
                  />
                </Button>
                {uploadedResumeName && (
                  <Chip
                    label={uploadedResumeName}
                    size="small"
                    onDelete={() => { setUploadedResumeName(''); setValue('resumeUrl', ''); }}
                  />
                )}
              </Box>
            </Stack>
          ) : addMode === 'excel' ? (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Upload an Excel file (<code>.xlsx</code> / <code>.xls</code>). Include a <b>Resume URL</b> column (Google Drive / public PDF link) so match scores are calculated automatically.
              </Typography>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => setUploadFile(e.target.files[0])}
                style={{ width: '100%' }}
              />
              {uploadFile && (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                  Selected: {uploadFile.name}
                </Typography>
              )}
            </Box>
          ) : (
            <Box sx={{ mt: 1.5 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Paste a Google Sheets link or a direct link to an Excel file (<code>.xlsx</code>).
                For Google Sheets, set sharing to <b>Anyone with the link → Viewer</b>. Include a <b>Resume URL</b> column to auto-calculate match scores.
              </Typography>
              <TextField
                label="Spreadsheet URL"
                fullWidth
                size="small"
                value={importUrl}
                onChange={(e) => { setImportUrl(e.target.value); setImportUrlError(''); }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                error={Boolean(importUrlError)}
                helperText={importUrlError}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setAddOpen(false); reset({}); setUploadFile(null); setImportUrlError(''); }}>
            Cancel
          </Button>
          {addMode === 'manual' ? (
            <Button variant="contained" onClick={handleSubmit(handleAddCandidate)} disabled={submitting}>
              {submitting ? <CircularProgress size={18} /> : 'Add Candidate'}
            </Button>
          ) : addMode === 'excel' ? (
            <Button variant="contained" onClick={handleUpload} disabled={!uploadFile || submitting}>
              {submitting ? <CircularProgress size={18} /> : 'Upload & Import'}
            </Button>
          ) : (
            <Button variant="contained" startIcon={<LinkIcon />} onClick={handleImportFromUrl} disabled={!importUrl.trim() || submitting}>
              {submitting ? <CircularProgress size={18} /> : 'Import Sheet'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Reopen Rejected Candidate Dialog */}
      <Dialog open={Boolean(reopenTarget)} onClose={() => setReopenTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Reopen Candidate</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Reopen <b>{reopenTarget?.fullName}</b> and clear their round elimination flag?
            </Typography>
            <FormControl fullWidth size="small">
              <InputLabel>Target Status</InputLabel>
              <Select
                label="Target Status"
                value={reopenStatus}
                onChange={(e) => setReopenStatus(e.target.value)}
              >
                <MenuItem value="IMPORTED">Imported (Reset to pipeline / re-assign)</MenuItem>
                <MenuItem value="ASSIGNED">Assigned (Keep round &amp; allow assignment)</MenuItem>
                <MenuItem value="INTERVIEW_COMPLETED">Completed (Hold / review in Rankings)</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Reason / Notes (optional)"
              size="small"
              fullWidth
              multiline
              rows={2}
              value={reopenNotes}
              onChange={(e) => setReopenNotes(e.target.value)}
              placeholder="e.g. Re-evaluating for next opening"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setReopenTarget(null)}>Cancel</Button>
          <Button variant="contained" color="warning" disabled={submitting} onClick={handleConfirmReopen}>
            {submitting ? 'Reopening...' : 'Reopen'}
          </Button>
        </DialogActions>
      </Dialog>

    </AdminLayout>
  );
}

export default AdminCandidatesPage;
