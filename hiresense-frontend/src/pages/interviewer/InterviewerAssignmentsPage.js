import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Card, CardContent, CardActions, Button,
  Chip, CircularProgress, Alert, Stack, TextField, MenuItem,
  Divider, Dialog, DialogTitle, DialogContent, DialogActions,
  FormControlLabel, Checkbox, Grid, Avatar, Tabs, Tab, InputAdornment,
} from '@mui/material';
import { PlayArrow, PersonSearch, Search, CheckCircleOutline, Schedule, AssignmentInd, Description } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import InterviewerLayout from '../../components/InterviewerLayout';
import { PageLoader } from '../../components/ui';
import { getAssignedCandidates, startSession } from '../../api/sessionApi';
import { tokens } from '../../theme/theme';

const SESSION_STATUS_COLORS = {
  PENDING: 'default',
  IN_PROGRESS: 'warning',
  COMPLETED: 'success',
};

const DIFFICULTY_LEVELS = ['EASY', 'MEDIUM', 'HARD'];

function InterviewerAssignmentsPage() {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Dialog state for starting a session & viewing JD
  const [startDialog, setStartDialog] = useState({ open: false, candidate: null });
  const [jdDialog, setJdDialog] = useState({ open: false, candidate: null });
  const [startForm, setStartForm] = useState({
    difficultyLevel: 'MEDIUM',
    questionCount: 10,
    topics: '',
    includeProjectQuestions: false,
  });
  const [starting, setStarting] = useState(false);

  const fetchCandidates = async () => {
    try {
      setLoading(true);
      const res = await getAssignedCandidates();
      setCandidates(res.data);
    } catch {
      setError('Failed to load assigned candidates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCandidates(); }, []);

  const openStartDialog = (candidate) => {
    setStartForm({
      difficultyLevel: 'MEDIUM',
      questionCount: 10,
      topics: '',
      includeProjectQuestions: false,
    });
    setStartDialog({ open: true, candidate });
  };

  const handleStartSession = async () => {
    const { candidate } = startDialog;
    if (!candidate?.sessionId) return;
    setStarting(true);
    try {
      await startSession(candidate.sessionId, {
        difficultyLevel: startForm.difficultyLevel,
        questionCount: Number(startForm.questionCount),
        topics: startForm.topics?.trim() || null,
        includeProjectQuestions: Boolean(startForm.includeProjectQuestions),
      });
      navigate(`/interviewer/sessions/${candidate.sessionId}`);
    } catch (err) {
      setError(err.response?.data || 'Failed to start session.');
      setStarting(false);
    }
  };

  const handleResumeSession = (sessionId) => {
    navigate(`/interviewer/sessions/${sessionId}`);
  };

  const totalAssigned = candidates.length;
  const pendingCount = candidates.filter((c) => c.sessionStatus === 'PENDING').length;
  const inProgressCount = candidates.filter((c) => c.sessionStatus === 'IN_PROGRESS').length;
  const completedCount = candidates.filter((c) => c.sessionStatus === 'COMPLETED').length;

  const filteredCandidates = candidates.filter((c) => {
    if (statusFilter !== 'ALL' && c.sessionStatus !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        (c.fullName || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.hiringDriveName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <InterviewerLayout>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>Interviewer Workbench</Typography>
        <Typography variant="body2" color="text.secondary">
          Review assigned candidates, inspect resume intelligence, and run structured technical interviews.
        </Typography>
      </Box>

      {/* KPI Summary Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          { label: 'Total Assigned', value: totalAssigned, icon: <AssignmentInd fontSize="small" color="primary" /> },
          { label: 'Ready to Start', value: pendingCount, icon: <Schedule fontSize="small" color="info" /> },
          { label: 'Active Sessions', value: inProgressCount, icon: <PlayArrow fontSize="small" color="warning" /> },
          { label: 'Completed', value: completedCount, icon: <CheckCircleOutline fontSize="small" color="success" /> },
        ].map((kpi) => (
          <Grid item xs={6} sm={3} key={kpi.label}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {kpi.label}
                  </Typography>
                  {kpi.icon}
                </Box>
                <Typography variant="h5" fontWeight={700}>
                  {kpi.value}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Filter Tabs & Search */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2.5 }}>
        <Tabs
          value={statusFilter}
          onChange={(_, v) => setStatusFilter(v)}
          sx={{ borderBottom: 1, borderColor: 'divider', minHeight: 40 }}
        >
          <Tab value="ALL" label={`All (${totalAssigned})`} sx={{ minHeight: 40, textTransform: 'none' }} />
          <Tab value="PENDING" label={`Pending (${pendingCount})`} sx={{ minHeight: 40, textTransform: 'none' }} />
          <Tab value="IN_PROGRESS" label={`In Progress (${inProgressCount})`} sx={{ minHeight: 40, textTransform: 'none' }} />
          <Tab value="COMPLETED" label={`Completed (${completedCount})`} sx={{ minHeight: 40, textTransform: 'none' }} />
        </Tabs>

        <TextField
          size="small"
          placeholder="Search candidate or drive..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ minWidth: 240 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {loading ? (
        <PageLoader variant="list" message="Loading assigned interviews..." />
      ) : filteredCandidates.length === 0 ? (
        <Box sx={{ textAlign: 'center', mt: 8 }}>
          <Typography color="text.secondary">
            {candidates.length === 0 ? 'No candidates assigned to you yet.' : 'No candidates match the selected filter.'}
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={2}>
          {filteredCandidates.map((c) => (
            <Grid item xs={12} md={6} key={c.candidateId}>
              <Card
                variant="outlined"
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'border-color 0.15s ease',
                  '&:hover': { borderColor: tokens.primary },
                }}
              >
                <CardContent sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                      <Avatar sx={{ width: 38, height: 38, bgcolor: tokens.primary, fontSize: 15, fontWeight: 600 }}>
                        {c.fullName?.charAt(0).toUpperCase() || 'C'}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography fontWeight={600} noWrap>{c.fullName}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                          {c.email}
                        </Typography>
                      </Box>
                    </Box>
                    {c.sessionStatus && (
                      <Chip
                        label={c.sessionStatus.replace('_', ' ')}
                        color={SESSION_STATUS_COLORS[c.sessionStatus] || 'default'}
                        size="small"
                      />
                    )}
                  </Box>

                  <Divider sx={{ my: 1.25 }} />

                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    <b>Drive:</b> {c.hiringDriveName}
                    {c.roundName ? ` · Round: ${c.roundName}` : ''}
                  </Typography>
                  {(c.scheduledAt || c.deliveryMode) && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      {c.scheduledAt && <><b>Schedule:</b> {String(c.scheduledAt).replace('T', ' ').slice(0, 16)}</>}
                      {c.scheduledAt && c.deliveryMode ? ' · ' : ''}
                      {c.deliveryMode && <><b>Mode:</b> {c.deliveryMode}</>}
                    </Typography>
                  )}
                  {c.meetingLink && (
                    <Typography variant="caption" color="primary" sx={{ display: 'block', mt: 0.25 }} noWrap>
                      <a href={c.meetingLink} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>
                        Join Meeting Link
                      </a>
                    </Typography>
                  )}
                  {!c.meetingLink && c.venueAddress && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }} noWrap>
                      <b>Venue:</b> {c.venueAddress}
                    </Typography>
                  )}
                </CardContent>

                <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PersonSearch />}
                      onClick={() => navigate(`/interviewer/candidates/${c.candidateId}/profile`, {
                        state: { candidateName: c.fullName },
                      })}
                    >
                      Resume Profile
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Description />}
                      onClick={() => setJdDialog({ open: true, candidate: c })}
                    >
                      Job Description
                    </Button>
                  </Box>

                  {c.sessionId && c.sessionStatus === 'PENDING' && (
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<PlayArrow />}
                      onClick={() => openStartDialog(c)}
                    >
                      Start Interview
                    </Button>
                  )}

                  {c.sessionId && c.sessionStatus === 'IN_PROGRESS' && (
                    <Button
                      size="small"
                      variant="contained"
                      color="warning"
                      startIcon={<PlayArrow />}
                      onClick={() => handleResumeSession(c.sessionId)}
                    >
                      Resume Interview
                    </Button>
                  )}

                  {c.sessionId && c.sessionStatus === 'COMPLETED' && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="success"
                      onClick={() => handleResumeSession(c.sessionId)}
                    >
                      View Evaluation
                    </Button>
                  )}

                  {!c.sessionId && (
                    <Chip label="No session assigned" size="small" variant="outlined" />
                  )}
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Start Session Dialog */}
      <Dialog
        open={startDialog.open}
        onClose={() => !starting && setStartDialog({ open: false, candidate: null })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Start Interview — {startDialog.candidate?.fullName}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              label="Difficulty Level"
              fullWidth
              value={startForm.difficultyLevel}
              onChange={(e) => setStartForm((p) => ({ ...p, difficultyLevel: e.target.value }))}
            >
              {DIFFICULTY_LEVELS.map((d) => (
                <MenuItem key={d} value={d}>{d}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Number of Questions"
              type="number"
              fullWidth
              inputProps={{ min: 1, max: 50 }}
              value={startForm.questionCount}
              onChange={(e) => setStartForm((p) => ({ ...p, questionCount: e.target.value }))}
              helperText="Between 1 and 50"
            />
            <TextField
              label="Focus Topics (Optional)"
              fullWidth
              placeholder="e.g. Spring Boot, SQL, System Design"
              value={startForm.topics}
              onChange={(e) => setStartForm((p) => ({ ...p, topics: e.target.value }))}
              helperText="Leave blank to use JD & candidate resume skills"
            />
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={Boolean(startForm.includeProjectQuestions)}
                  onChange={(e) => setStartForm((p) => ({ ...p, includeProjectQuestions: e.target.checked }))}
                />
              }
              label={<Typography variant="body2">Include project-based questions from candidate&apos;s resume</Typography>}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setStartDialog({ open: false, candidate: null })} disabled={starting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleStartSession}
            disabled={starting || !startForm.difficultyLevel || !startForm.questionCount}
          >
            {starting ? <CircularProgress size={18} color="inherit" /> : 'Start'}
          </Button>
        </DialogActions>
      </Dialog>
      {/* Job Description & Round Schedule Dialog */}
      <Dialog
        open={jdDialog.open}
        onClose={() => setJdDialog({ open: false, candidate: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {jdDialog.candidate?.hiringDriveName || 'Hiring Drive'}
          {jdDialog.candidate?.roundName ? ` — ${jdDialog.candidate.roundName}` : ''}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {(jdDialog.candidate?.scheduledAt || jdDialog.candidate?.deliveryMode || jdDialog.candidate?.meetingLink || jdDialog.candidate?.venueAddress) && (
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: tokens.muted }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 0.5 }}>
                  INTERVIEW SCHEDULE &amp; LOGISTICS
                </Typography>
                {jdDialog.candidate?.scheduledAt && (
                  <Typography variant="body2">
                    <b>Scheduled:</b> {String(jdDialog.candidate.scheduledAt).replace('T', ' ').slice(0, 16)}
                  </Typography>
                )}
                {jdDialog.candidate?.deliveryMode && (
                  <Typography variant="body2">
                    <b>Mode:</b> {jdDialog.candidate.deliveryMode}
                  </Typography>
                )}
                {jdDialog.candidate?.meetingLink && (
                  <Typography variant="body2">
                    <b>Meeting Link:</b>{' '}
                    <a href={jdDialog.candidate.meetingLink} target="_blank" rel="noreferrer">
                      {jdDialog.candidate.meetingLink}
                    </a>
                  </Typography>
                )}
                {jdDialog.candidate?.venueAddress && (
                  <Typography variant="body2">
                    <b>Venue:</b> {jdDialog.candidate.venueAddress}
                  </Typography>
                )}
                {jdDialog.candidate?.roundInstructions && (
                  <Typography variant="body2" sx={{ mt: 0.5 }}>
                    <b>Round Instructions:</b> {jdDialog.candidate.roundInstructions}
                  </Typography>
                )}
              </Box>
            )}

            {jdDialog.candidate?.requiredSkills && (
              <Box>
                <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 0.75 }}>
                  REQUIRED SKILLS
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {jdDialog.candidate.requiredSkills.split(',').filter((s) => s.trim()).map((skill) => (
                    <Chip key={skill.trim()} label={skill.trim()} size="small" variant="outlined" color="primary" />
                  ))}
                </Box>
              </Box>
            )}

            <Box>
              <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ display: 'block', mb: 0.5 }}>
                JOB DESCRIPTION
              </Typography>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
                {jdDialog.candidate?.jobDescription || 'No job description provided for this hiring drive.'}
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setJdDialog({ open: false, candidate: null })}>Close</Button>
        </DialogActions>
      </Dialog>
    </InterviewerLayout>
  );
}

export default InterviewerAssignmentsPage;
