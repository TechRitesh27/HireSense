import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Typography, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, Dialog,
  DialogTitle, DialogContent, DialogActions, TextField, Stack,
  CircularProgress, Alert, IconButton, Tooltip, Breadcrumbs,
  Link, Select, MenuItem, InputLabel, FormControl, OutlinedInput,
  Avatar, ListItemAvatar, ListItemText, Tabs, Tab, Collapse,
} from '@mui/material';
import {
  Add, Upload, PersonAddAlt, MeetingRoom, EmojiEvents, OpenInNew, Link as LinkIcon, Insights, FilterList, Visibility, Edit, DeleteOutline, Refresh, UploadFile, Restore,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { ToastBridge } from '../../context/ToastContext';
import { ResumePreviewDialog } from '../../components/ui';
import { getCandidates, createCandidate, updateCandidate, deleteCandidate, recalculateAtsScores, uploadCandidatesExcel, importCandidatesFromUrl, bulkAtsFilter, reopenCandidate } from '../../api/candidateApi';
import { uploadPublicResume } from '../../api/publicApi';
import { assignInterviewers } from '../../api/assignmentApi';
import { getInterviewers } from '../../api/userApi';
import { getRounds } from '../../api/roundApi';
import { getCandidateWorkflowColor, getCandidateWorkflowHint, getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';

function AdminCandidatesPage() {
  const { hiringDriveId } = useParams();
  const navigate = useNavigate();

  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Dialogs
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState('manual'); // 'manual' | 'excel' | 'url'
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);

  // URL import
  const [importUrl, setImportUrl] = useState('');
  const [importUrlError, setImportUrlError] = useState('');

  // Interviewer list for assign dialog
  const [interviewers, setInterviewers] = useState([]);
  const [interviewersLoading, setInterviewersLoading] = useState(false);
  const [selectedInterviewerIds, setSelectedInterviewerIds] = useState([]);

  // Rounds list for assign dialog
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');

  // ATS sort / filter / bulk shortlist (default sorted by ATS score High -> Low)
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [atsSortDesc, setAtsSortDesc] = useState(true);
  const [minAtsFilter, setMinAtsFilter] = useState('');
  const [atsTopN, setAtsTopN] = useState('');
  const [atsRejectBelow, setAtsRejectBelow] = useState(false);
  const [atsTargetRoundId, setAtsTargetRoundId] = useState('');
  const [atsProcessing, setAtsProcessing] = useState(false);
  const [recalculatingAts, setRecalculatingAts] = useState(false);
  const [previewCandidate, setPreviewCandidate] = useState(null);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [uploadedResumeName, setUploadedResumeName] = useState('');

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();

  const fetchCandidates = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [res, rRes] = await Promise.all([
        getCandidates(hiringDriveId),
        getRounds(hiringDriveId).catch(() => ({ data: [] })),
      ]);
      setCandidates(res.data);
      setRounds(rRes.data || []);
      if (rRes.data?.length > 0 && !atsTargetRoundId) {
        setAtsTargetRoundId(rRes.data[0].id);
      }
    } catch {
      if (!silent) setError('Failed to load candidates.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [hiringDriveId, atsTargetRoundId]);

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
        sendEmail: true,
      });
      setSuccess(
        `ATS Filter applied: ${res.data?.advancedCount ?? 0} advanced` +
        (atsRejectBelow ? `, ${res.data?.rejectedCount ?? 0} rejected & emailed.` : '.')
      );
      fetchCandidates();
    } catch (err) {
      setError(err.response?.data || 'ATS filtering failed.');
    } finally {
      setAtsProcessing(false);
    }
  };

  const activeFilterCount = [
    searchQuery.trim() !== '',
    statusFilter !== 'ALL',
    minAtsFilter !== '',
    atsTopN !== '',
  ].filter(Boolean).length;

  const displayedCandidates = candidates
    .filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (minAtsFilter !== '' && (c.jdMatchScore ?? -1) < Number(minAtsFilter)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${c.fullName || ''} ${c.email || ''} ${c.collegeName || ''} ${c.currentCompany || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (!atsSortDesc) return 0;
      return (b.jdMatchScore ?? -1) - (a.jdMatchScore ?? -1);
    });

  useEffect(() => { fetchCandidates(); }, [fetchCandidates]);

  // Auto-refresh silently while any candidate resume is still analyzing in the background
  const hasAnalyzing = candidates.some(
    (c) => c.resumeUrl && c.jdMatchScore == null && !c.resumeProfileStatus
  );

  useEffect(() => {
    if (!hasAnalyzing) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      fetchCandidates(true);
      if (attempts >= 12) {
        clearInterval(timer);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [hasAnalyzing, fetchCandidates]);

  // Load interviewers when assign dialog opens
  const openAssignDialog = async (candidate) => {
    setSelectedCandidate(candidate);
    setSelectedInterviewerIds([]);
    setSelectedRoundId('');
    setAssignOpen(true);

    setInterviewersLoading(true);
    try {
      const [ivRes, roundRes] = await Promise.all([
        interviewers.length === 0 ? getInterviewers() : Promise.resolve({ data: interviewers }),
        getRounds(hiringDriveId),
      ]);
      const allRounds = roundRes.data || [];
      setInterviewers(ivRes.data);
      setRounds(allRounds);
      const interviewerRounds = allRounds.filter((r) => r.requiresInterviewer !== false);
      if (candidate.currentRoundId && interviewerRounds.some((r) => r.id === candidate.currentRoundId)) {
        setSelectedRoundId(candidate.currentRoundId);
      } else if (interviewerRounds.length > 0) {
        setSelectedRoundId(interviewerRounds[0].id);
      }
    } catch {
      setError('Failed to load interviewers or rounds.');
    } finally {
      setInterviewersLoading(false);
    }
  };

  const handleAddCandidate = async (data) => {
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...data,
        graduationYear: data.graduationYear ? parseInt(data.graduationYear, 10) : null,
      };
      if (editingCandidate) {
        await updateCandidate(hiringDriveId, editingCandidate.id, payload);
        setSuccess('Candidate updated successfully.');
      } else {
        await createCandidate(hiringDriveId, payload);
        setSuccess('Candidate added successfully.');
      }
      reset();
      setEditingCandidate(null);
      setAddOpen(false);
      fetchCandidates();
    } catch (err) {
      setError(err.response?.data || 'Failed to save candidate.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditCandidate = (c) => {
    setEditingCandidate(c);
    setUploadedResumeName('');
    setAddMode('manual');
    reset({
      fullName: c.fullName || '',
      email: c.email || '',
      phone: c.phone || '',
      collegeName: c.collegeName || '',
      degree: c.degree || '',
      branch: c.branch || '',
      graduationYear: c.graduationYear || '',
      resumeUrl: c.resumeUrl || '',
    });
    setAddOpen(true);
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
      setError(err.response?.data || 'Resume upload failed (PDF/DOCX up to 5MB).');
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  };

  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenStatus, setReopenStatus] = useState('IMPORTED');
  const [reopenNotes, setReopenNotes] = useState('');

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    setError('');
    try {
      await deleteCandidate(hiringDriveId, deleteTarget.id);
      setSuccess(`Deleted candidate "${deleteTarget.fullName}".`);
      setDeleteTarget(null);
      fetchCandidates();
    } catch (err) {
      setError(err.response?.data || 'Failed to delete candidate.');
    } finally {
      setSubmitting(false);
    }
  };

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
      setError(err.response?.data?.message || err.response?.data || 'Failed to reopen candidate.');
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
      setSuccess(`Queued ATS recalculation for ${res.data?.queuedCount ?? 0} candidate(s) with resumes. Refresh in a few seconds to see updated scores.`);
      setTimeout(() => fetchCandidates(), 3000);
    } catch (err) {
      setError(err.response?.data || 'Failed to recalculate ATS scores.');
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
      setError(err.response?.data || 'Upload failed.');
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
      const msg = err.response?.data?.message || err.response?.data || 'Import failed. Make sure the sheet is publicly accessible.';
      setImportUrlError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedInterviewerIds.length || !selectedCandidate || !selectedRoundId) return;
    setSubmitting(true);
    try {
      await assignInterviewers(hiringDriveId, selectedCandidate.id, selectedInterviewerIds, selectedRoundId);
      setSuccess('Interviewer(s) assigned successfully.');
      setAssignOpen(false);
      setSelectedInterviewerIds([]);
      setSelectedRoundId('');
      fetchCandidates();
    } catch (err) {
      setError(err.response?.data || 'Assignment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const closeAssignDialog = () => {
    setAssignOpen(false);
    setSelectedInterviewerIds([]);
    setSelectedRoundId('');
  };

  return (
    <AdminLayout>
      {/* Breadcrumb */}
      <Breadcrumbs sx={{ mb: 2 }}>
        <Link component="button" variant="body2" underline="hover" onClick={() => navigate('/admin/hiring-drives')}>
          Hiring Drives
        </Link>
        <Typography variant="body2" color="text.primary">Candidates</Typography>
      </Breadcrumbs>

      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5">Candidates</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" startIcon={<Insights />} onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/operations`)}>
            Operations
          </Button>
          <Button variant="outlined" startIcon={<MeetingRoom />} onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/rounds`)}>
            Manage Rounds
          </Button>
          <Button variant="outlined" startIcon={<EmojiEvents />} onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/rankings`)}>
            Rankings
          </Button>
          <Button
            variant={filtersOpen || activeFilterCount > 0 ? 'contained' : 'outlined'}
            color={filtersOpen || activeFilterCount > 0 ? 'secondary' : 'inherit'}
            startIcon={<FilterList />}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters & ATS'}
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => { setEditingCandidate(null); reset({}); setAddMode('manual'); setImportUrlError(''); setAddOpen(true); }}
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
      <Collapse in={filtersOpen}>
        <Paper variant="outlined" sx={{ p: 2, mb: 2, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
          <TextField
            label="Search Name / Email"
            size="small"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ minWidth: 200 }}
          />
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
            {atsSortDesc ? 'ATS: High → Low' : 'Default Order'}
          </Button>
          <TextField
            label="Min ATS (%)"
            type="number"
            size="small"
            value={minAtsFilter}
            onChange={(e) => setMinAtsFilter(e.target.value)}
            sx={{ width: 120 }}
          />
          <TextField
            label="Top N"
            type="number"
            size="small"
            value={atsTopN}
            onChange={(e) => setAtsTopN(e.target.value)}
            sx={{ width: 100 }}
          />
          {rounds.length > 0 && (
            <TextField
              select
              label="Advance To Round"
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
            onClick={() => setAtsRejectBelow((v) => !v)}
          >
            {atsRejectBelow ? 'Auto-Reject Below: ON' : 'Auto-Reject Below: OFF'}
          </Button>
          <Button
            size="small"
            variant="contained"
            disabled={atsProcessing}
            onClick={handleBulkAtsFilter}
          >
            {atsProcessing ? 'Applying...' : 'Apply ATS Shortlist'}
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Refresh fontSize="small" />}
            disabled={recalculatingAts}
            onClick={handleRecalculateAts}
          >
            {recalculatingAts ? 'Recalculating...' : 'Recalculate ATS'}
          </Button>
          {activeFilterCount > 0 && (
            <Button
              size="small"
              onClick={() => { setSearchQuery(''); setStatusFilter('ALL'); setMinAtsFilter(''); setAtsTopN(''); }}
            >
              Clear
            </Button>
          )}
        </Paper>
      </Collapse>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.50' }}>
                <TableCell><b>Candidate</b></TableCell>
                <TableCell><b>Experience / Education</b></TableCell>
                <TableCell><b>ATS Score</b></TableCell>
                <TableCell><b>Status</b></TableCell>
                <TableCell align="center"><b>Actions</b></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {displayedCandidates.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No candidates match the current filter
                  </TableCell>
                </TableRow>
              ) : (
                displayedCandidates.map((c) => (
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
                        <Tooltip title="Resume parsed, but this hiring drive has no Required Skills configured for ATS %">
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
                      {c.resumeUrl && (
                        <Tooltip title="Preview Resume">
                          <IconButton size="small" onClick={() => setPreviewCandidate(c)}>
                            <Visibility fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip title="Edit Candidate">
                        <IconButton size="small" onClick={() => openEditCandidate(c)}>
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Candidate">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget(c)}>
                          <DeleteOutline fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {c.status === 'REJECTED' ? (
                        <Tooltip title="Reopen Rejected Candidate">
                          <IconButton size="small" color="warning" onClick={() => openReopenDialog(c)}>
                            <Restore fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        <Tooltip title="Assign Interviewer">
                          <span>
                            <IconButton size="small" onClick={() => openAssignDialog(c)}>
                              <PersonAddAlt fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      )}
                      <Tooltip title="Open candidate workflow details">
                        <IconButton
                          size="small"
                          onClick={() => navigate(`/admin/candidates/${c.id}`, {
                            state: { candidateName: c.fullName, hiringDriveId }
                          })}
                        >
                          <OpenInNew fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Unified Add / Edit / Import Candidates Dialog */}
      <Dialog
        open={addOpen}
        onClose={() => { setAddOpen(false); setEditingCandidate(null); reset({}); setUploadFile(null); setImportUrlError(''); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ pb: 1 }}>{editingCandidate ? 'Edit Candidate' : 'Add Candidates'}</DialogTitle>
        {!editingCandidate && (
          <Tabs
            value={addMode}
            onChange={(_, v) => setAddMode(v)}
            sx={{ px: 3, borderBottom: '1px solid #e4e4e7' }}
          >
            <Tab value="manual" label="Manual Entry" />
            <Tab value="excel" label="Upload Excel" icon={<Upload fontSize="small" />} iconPosition="start" />
            <Tab value="url" label="Import from URL" icon={<LinkIcon fontSize="small" />} iconPosition="start" />
          </Tabs>
        )}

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
                Upload an Excel file (<code>.xlsx</code> / <code>.xls</code>). Include a <b>Resume URL</b> column (Google Drive / public PDF link) so ATS scores are calculated automatically.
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
                For Google Sheets, set sharing to <b>Anyone with the link → Viewer</b>. Include a <b>Resume URL</b> column to auto-calculate ATS scores.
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
          <Button onClick={() => { setAddOpen(false); setEditingCandidate(null); reset({}); setUploadFile(null); setImportUrlError(''); }}>
            Cancel
          </Button>
          {addMode === 'manual' ? (
            <Button variant="contained" onClick={handleSubmit(handleAddCandidate)} disabled={submitting}>
              {submitting ? <CircularProgress size={18} /> : editingCandidate ? 'Save Changes' : 'Add Candidate'}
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

      {/* Assign Interviewer Dialog */}
      <Dialog open={assignOpen} onClose={closeAssignDialog} maxWidth="xs" fullWidth>
        <DialogTitle>Assign Interviewer</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Candidate: <b>{selectedCandidate?.fullName}</b>
          </Typography>

          {interviewersLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Stack spacing={2}>
              {/* Round selector (only rounds requiring an interviewer) */}
              {rounds.filter((r) => r.requiresInterviewer !== false).length === 0 ? (
                <Alert severity="warning">
                  No interviewer-led rounds (Technical / HR / GD) configured for this hiring drive.
                </Alert>
              ) : (
                <FormControl fullWidth size="small">
                  <InputLabel>Interview Round</InputLabel>
                  <Select
                    value={selectedRoundId}
                    onChange={(e) => setSelectedRoundId(e.target.value)}
                    input={<OutlinedInput label="Interview Round" />}
                  >
                    {rounds
                      .filter((r) => r.requiresInterviewer !== false)
                      .map((r) => (
                        <MenuItem key={r.id} value={r.id}>
                          #{r.roundOrder} {r.name} ({r.roundType})
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
              )}

              {/* Interviewer selector */}
              {interviewers.length === 0 ? (
                <Alert severity="warning">
                  No interviewers found in this company. Add interviewers first.
                </Alert>
              ) : (
                <FormControl fullWidth size="small">
                  <InputLabel>Select Interviewer(s)</InputLabel>
                  <Select
                    multiple
                    value={selectedInterviewerIds}
                    onChange={(e) => setSelectedInterviewerIds(e.target.value)}
                    input={<OutlinedInput label="Select Interviewer(s)" />}
                    renderValue={(selected) => (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {selected.map((id) => {
                          const iv = interviewers.find((i) => i.id === id);
                          return <Chip key={id} label={iv?.fullName || id} size="small" />;
                        })}
                      </Box>
                    )}
                  >
                    {interviewers.map((iv) => (
                      <MenuItem key={iv.id} value={iv.id}>
                        <ListItemAvatar sx={{ minWidth: 36 }}>
                          <Avatar sx={{ width: 28, height: 28, fontSize: 13, bgcolor: 'secondary.light' }}>
                            {iv.fullName[0]}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primary={iv.fullName}
                          secondary={iv.email}
                          primaryTypographyProps={{ variant: 'body2' }}
                          secondaryTypographyProps={{ variant: 'caption' }}
                        />
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={closeAssignDialog}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleAssign}
            disabled={!selectedInterviewerIds.length || !selectedRoundId || submitting}
          >
            {submitting ? <CircularProgress size={18} /> : `Assign (${selectedInterviewerIds.length})`}
          </Button>
        </DialogActions>
      </Dialog>
      {/* Resume Preview Dialog */}
      <ResumePreviewDialog
        open={Boolean(previewCandidate)}
        onClose={() => setPreviewCandidate(null)}
        resumeUrl={previewCandidate?.resumeUrl}
        fileName={previewCandidate ? `${previewCandidate.fullName}_Resume` : ''}
      />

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

      {/* Delete Candidate Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete Candidate</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to delete <b>{deleteTarget?.fullName}</b> ({deleteTarget?.email})? This will also remove their scores and assignments for this drive.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={submitting} onClick={handleConfirmDelete}>
            {submitting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminCandidatesPage;
