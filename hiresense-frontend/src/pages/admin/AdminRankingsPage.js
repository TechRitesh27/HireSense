import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Avatar,
  MenuItem,
  TextField,
  Tabs,
  Tab,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import {
  EmojiEvents,
  CheckCircleOutline,
  CancelOutlined,
  Visibility,
} from '@mui/icons-material';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import RoundReview from './RoundReview';
import { useAuth } from '../../context/AuthContext';
import AdminLayout from '../../components/AdminLayout';
import { ToastBridge } from '../../context/ToastContext';
import { PageHeader, StatusBadge, EmptyState, DriveNavHeader, PageLoader, DataPagination, usePagination } from '../../components/ui';
import { getOverallRankings } from '../../api/rankingApi';
import { getRounds } from '../../api/roundApi';
import { updateCandidateDecision } from '../../api/candidateApi';
import { getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';
import { tokens } from '../../theme/theme';

const MEDAL_COLORS = ['#eab308', '#94a3b8', '#d97706'];

const STATUS_BADGE_VARIANT = {
  IMPORTED: 'neutral',
  ASSIGNED: 'info',
  INTERVIEW_IN_PROGRESS: 'warning',
  INTERVIEW_COMPLETED: 'info',
  SELECTED: 'success',
  REJECTED: 'error',
};

function AdminRankingsPage() {
  const { hiringDriveId } = useParams();
  const navigate = useNavigate();

  const [params, setParams] = useSearchParams();
  const tab = params.get('view') === 'overall' ? 'overall' : 'round';
  const { hasPermission } = useAuth();
  const canDecide = hasPermission('RANKINGS_DECIDE');
  const [rounds, setRounds] = useState([]);
  const round = rounds.find(r => r.id === params.get('round')) || rounds[0];
  const selectedRound = round?.id || '';
  const next = rounds[rounds.indexOf(round) + 1];
  const [overallRankings, setOverallRankings] = useState([]);
  const overallPg = usePagination(overallRankings, 10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Decision dialog state
  const [decisionTarget, setDecisionTarget] = useState(null);
  const [decisionStatus, setDecisionStatus] = useState('SELECTED');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [savingDecision, setSavingDecision] = useState(false);

  const loadOverall = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getOverallRankings(hiringDriveId);
      setOverallRankings(res.data);
    } catch {
      setError('Failed to load overall leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [hiringDriveId]);

  useEffect(() => {
    let active = true;
    setRounds([]);
    getRounds(hiringDriveId)
      .then(res => { if (active) setRounds(res.data); })
      .catch(() => { if (active) setError('Failed to load rounds.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [hiringDriveId]);

  useEffect(() => {
    if (tab === 'overall') loadOverall();
  }, [tab, loadOverall]);

  const openDecisionDialog = (candidate, defaultStatus) => {
    setDecisionTarget(candidate);
    setDecisionStatus(defaultStatus);
    setDecisionNotes(candidate.decisionNotes || '');
    setSendEmail(false);
  };

  const handleSaveDecision = async () => {
    if (!decisionTarget) return;
    setSavingDecision(true);
    try {
      await updateCandidateDecision(
        hiringDriveId,
        decisionTarget.candidateId,
        decisionStatus,
        decisionNotes,
        sendEmail
      );
      setSuccess(
        `Updated decision for ${decisionTarget.fullName} to ${decisionStatus}` +
        (sendEmail && decisionStatus !== 'INTERVIEW_COMPLETED' ? ' (email requested).' : '.')
      );
      setDecisionTarget(null);
      await loadOverall();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update decision.');
    } finally {
      setSavingDecision(false);
    }
  };

  return (
    <AdminLayout>
      <DriveNavHeader hiringDriveId={hiringDriveId} activeTab="rankings" />

      <PageHeader
        title="Hiring decisions"
      />

      <ToastBridge
        error={error}
        success={success}
        onClearError={() => setError('')}
        onClearSuccess={() => setSuccess('')}
      />

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 2,
          mb: 2.5,
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
        <Tabs value={tab} onChange={(_, view) => setParams({ view, round: selectedRound })}>
          <Tab value="round" label="Round decisions" />
          <Tab value="overall" label="Overall results" />
        </Tabs>

        {tab === 'round' && rounds.length > 0 && (
          <TextField
            select
            label="Round"
            size="small"
            value={selectedRound}
            onChange={(e) => setParams({ round: e.target.value })}
            sx={{ minWidth: 220, maxWidth: '100%', mb: 1 }}
          >
            {rounds.map((r) => (
              <MenuItem key={r.id} value={r.id}>
                Round {r.roundOrder} / {r.name}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Box>

      {loading ? (
        <PageLoader variant="table" message="Loading rankings & decisions..." />
      ) : tab === 'overall' ? (
        overallRankings.length === 0 ? (
          <EmptyState
            icon={<EmojiEvents />}
            title="No completed evaluations yet"
            description="Completed interview sessions will appear here with skill-wise evidence and overall rankings."
          />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell width={70}>Rank</TableCell>
                  <TableCell>Candidate</TableCell>
                  <TableCell align="center">Overall Score</TableCell>
                  <TableCell>Round Scores</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {overallPg.pagedItems.map((c) => {
                  const medalColor = c.rank <= 3 ? MEDAL_COLORS[c.rank - 1] : null;
                  return (
                    <TableRow key={c.candidateId}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          {medalColor && <EmojiEvents sx={{ fontSize: 16, color: medalColor }} />}
                          #{c.rank}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                          <Avatar sx={{ width: 28, height: 28, fontSize: 12, bgcolor: tokens.primary, color: '#fafafa' }}>
                            {c.fullName?.[0]?.toUpperCase() || '?'}
                          </Avatar>
                          <Box>
                            <Typography
                              variant="body2"
                              fontWeight={600}
                              sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                              onClick={() => navigate(`/admin/candidates/${c.candidateId}`, {
                                state: { candidateName: c.fullName, hiringDriveId },
                              })}
                            >
                              {c.fullName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">{c.email}</Typography>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {c.overallScore.toFixed(1)}%
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {c.roundsCompleted} round(s)
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                          {c.roundScores?.length > 0 ? (
                            c.roundScores.map((rs) => (
                              <StatusBadge
                                key={rs.roundId || rs.roundName}
                                label={`${rs.roundName}: ${Math.round(rs.score ?? 0)}%`}
                                variant={rs.score >= 70 ? 'success' : rs.score >= 45 ? 'warning' : 'error'}
                              />
                            ))
                          ) : (
                            <Typography variant="caption" color="text.secondary">
                              {c.roundsCompleted} round(s)
                            </Typography>
                          )}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          label={getCandidateWorkflowLabel(c.status)}
                          variant={STATUS_BADGE_VARIANT[c.status] || 'neutral'}
                        />
                        {c.decisionNotes && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.4, maxWidth: 200 }} noWrap>
                            {c.decisionNotes}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'inline-flex', gap: 0.75, alignItems: 'center' }}>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Visibility fontSize="small" />}
                            onClick={() => navigate(`/admin/candidates/${c.candidateId}`, {
                              state: { candidateName: c.fullName, hiringDriveId },
                            })}
                          >
                            View
                          </Button>
                          {c.status === 'SELECTED' ? (
                            <>
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<CheckCircleOutline fontSize="small" />}
                                onClick={() => navigate(`/admin/candidates/${c.candidateId}`, {
                                  state: { candidateName: c.fullName, hiringDriveId, initialTab: 3 },
                                })}
                              >
                                Selected · Offer &amp; BGV
                              </Button>
                            </>
                          ) : c.status === 'REJECTED' ? (
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              disabled
                              startIcon={<CancelOutlined fontSize="small" />}
                            >
                              Rejected
                            </Button>
                          ) : (
                            <>
                              <Button
                                size="small"
                                variant="outlined"
                                startIcon={<CheckCircleOutline fontSize="small" />}
                                disabled={!canDecide} onClick={() => openDecisionDialog(c, 'SELECTED')}
                              >
                                Select
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<CancelOutlined fontSize="small" />}
                                disabled={!canDecide} onClick={() => openDecisionDialog(c, 'REJECTED')}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <DataPagination
              count={overallPg.totalCount}
              page={overallPg.page}
              rowsPerPage={overallPg.rowsPerPage}
              onPageChange={overallPg.setPage}
              onRowsPerPageChange={overallPg.setRowsPerPage}
            />
          </TableContainer>
        )
      ) : round ? (
        <RoundReview key={selectedRound} driveId={hiringDriveId} round={round} next={next}
          onSaved={(message, failure) => failure ? setError(failure) : setSuccess(message)} />
      ) : (
        <Button variant="contained" onClick={() => navigate('/admin/hiring-drives/' + hiringDriveId + '/rounds')}>
          Set up your first round
        </Button>
      )}

      {/* Human-in-the-Loop Decision Dialog */}
      <Dialog open={Boolean(decisionTarget)} onClose={() => setDecisionTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Record Hiring Decision</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Candidate: <b>{decisionTarget?.fullName}</b>
          </Typography>
          <TextField
            select
            fullWidth
            label="Decision"
            size="small"
            value={decisionStatus}
            onChange={(e) => setDecisionStatus(e.target.value)}
            sx={{ mb: 2 }}
          >
            <MenuItem value="SELECTED">Selected</MenuItem>
            <MenuItem value="REJECTED">Rejected</MenuItem>
            <MenuItem value="INTERVIEW_COMPLETED">Hold / Review Later</MenuItem>
          </TextField>
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Decision Notes (optional)"
            placeholder="Summarize evidence or reasoning for this decision..."
            value={decisionNotes}
            onChange={(e) => setDecisionNotes(e.target.value)}
            sx={{ mb: 1.5 }}
          />
          {decisionStatus !== 'INTERVIEW_COMPLETED' && (
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
              }
              label={
                <Typography variant="body2">
                  Email {decisionTarget?.email} with the decision and notes
                </Typography>
              }
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setDecisionTarget(null)}>Cancel</Button>
          <Button variant="contained" disabled={savingDecision} onClick={handleSaveDecision}>
            {savingDecision ? 'Saving...' : 'Save Decision'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminRankingsPage;
