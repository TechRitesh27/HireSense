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
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { ToastBridge } from '../../context/ToastContext';
import { PageHeader, StatusBadge, EmptyState, DriveNavHeader, PageLoader, DataPagination, usePagination } from '../../components/ui';
import { getRankings, getOverallRankings } from '../../api/rankingApi';
import { getRounds, shortlistCandidates, autoShortlistCandidates } from '../../api/roundApi';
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

  const [tab, setTab] = useState('overall');
  const [rounds, setRounds] = useState([]);
  const [selectedRound, setSelectedRound] = useState('');
  const [roundRankings, setRoundRankings] = useState([]);
  const [overallRankings, setOverallRankings] = useState([]);
  const overallPg = usePagination(overallRankings, 10);
  const roundPg = usePagination(roundRankings, 10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Decision dialog state
  const [decisionTarget, setDecisionTarget] = useState(null);
  const [decisionStatus, setDecisionStatus] = useState('SELECTED');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [savingDecision, setSavingDecision] = useState(false);

  // Round-by-round shortlisting state
  const [selectedForShortlist, setSelectedForShortlist] = useState([]);
  const [shortlisting, setShortlisting] = useState(false);
  const [autoMinScore, setAutoMinScore] = useState('');
  const [autoTopN, setAutoTopN] = useState('');
  const [autoRejectRemaining, setAutoRejectRemaining] = useState(true);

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
    const fetchRounds = async () => {
      try {
        const res = await getRounds(hiringDriveId);
        setRounds(res.data);
        if (res.data.length > 0) {
          setSelectedRound(res.data[0].id);
        }
      } catch {
        setError('Failed to load rounds.');
      }
    };
    fetchRounds();
    loadOverall();
  }, [hiringDriveId, loadOverall]);

  useEffect(() => {
    if (tab !== 'round' || !selectedRound) return;
    const fetchRoundRankings = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await getRankings(hiringDriveId, selectedRound);
        setRoundRankings(res.data);
      } catch {
        setError('Failed to load round rankings.');
        setRoundRankings([]);
      } finally {
        setLoading(false);
      }
    };
    fetchRoundRankings();
  }, [hiringDriveId, selectedRound, tab]);

  const openDecisionDialog = (candidate, defaultStatus) => {
    setDecisionTarget(candidate);
    setDecisionStatus(defaultStatus);
    setDecisionNotes(candidate.decisionNotes || '');
    setSendEmail(defaultStatus === 'SELECTED' || defaultStatus === 'REJECTED');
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
        (sendEmail && decisionStatus !== 'INTERVIEW_COMPLETED' ? ' (email queued).' : '.')
      );
      setDecisionTarget(null);
      await loadOverall();
    } catch (err) {
      setError(err.response?.data || 'Failed to update decision.');
    } finally {
      setSavingDecision(false);
    }
  };

  const toggleShortlistSelection = (candidateId) => {
    setSelectedForShortlist((prev) =>
      prev.includes(candidateId) ? prev.filter((id) => id !== candidateId) : [...prev, candidateId]
    );
  };

  const handleShortlistSelected = async (notifyByEmail) => {
    if (!selectedRound || selectedForShortlist.length === 0) return;
    setShortlisting(true);
    try {
      const currentIdx = rounds.findIndex((r) => r.id === selectedRound);
      const nextRound = currentIdx >= 0 && currentIdx + 1 < rounds.length ? rounds[currentIdx + 1] : null;
      await shortlistCandidates(hiringDriveId, selectedRound, {
        candidateIds: selectedForShortlist,
        nextRoundId: nextRound ? nextRound.id : null,
        sendEmail: notifyByEmail,
      });
      setSuccess(
        `Shortlisted ${selectedForShortlist.length} candidate(s)` +
        (notifyByEmail ? ' and queued email notifications.' : '.')
      );
      setSelectedForShortlist([]);
      const res = await getRankings(hiringDriveId, selectedRound);
      setRoundRankings(res.data);
    } catch (err) {
      setError(err.response?.data || 'Failed to shortlist candidates.');
    } finally {
      setShortlisting(false);
    }
  };

  const handleAutoShortlist = async () => {
    if (!selectedRound) return;
    setShortlisting(true);
    setError('');
    setSuccess('');
    try {
      const currentIdx = rounds.findIndex((r) => r.id === selectedRound);
      const nextRound = currentIdx >= 0 && currentIdx + 1 < rounds.length ? rounds[currentIdx + 1] : null;
      const res = await autoShortlistCandidates(hiringDriveId, selectedRound, {
        minScore: autoMinScore !== '' ? Number(autoMinScore) : null,
        topN: autoTopN !== '' ? Number(autoTopN) : null,
        nextRoundId: nextRound ? nextRound.id : null,
        sendEmail: true,
        rejectRemaining: autoRejectRemaining,
      });
      setSuccess(
        `Auto-shortlisted ${res.data?.shortlistedCount ?? 0} candidate(s)` +
        (nextRound ? ` to ${nextRound.name}` : '') +
        (autoRejectRemaining ? ' and rejected/emailed remaining.' : '.')
      );
      const rRes = await getRankings(hiringDriveId, selectedRound);
      setRoundRankings(rRes.data);
    } catch (err) {
      setError(err.response?.data || 'Failed to auto-shortlist candidates.');
    } finally {
      setShortlisting(false);
    }
  };

  return (
    <AdminLayout>
      <DriveNavHeader hiringDriveId={hiringDriveId} activeTab="rankings" />

      <PageHeader
        title="Candidate Leaderboard & Evidence"
        subtitle="Compare candidates across rounds with skill-wise evaluation evidence and record final hiring decisions."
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
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab value="overall" label="Overall Leaderboard & Skill Evidence" />
          <Tab value="round" label="Per-Round Rankings" />
        </Tabs>

        {tab === 'round' && rounds.length > 0 && (
          <TextField
            select
            label="Interview Round"
            size="small"
            value={selectedRound}
            onChange={(e) => setSelectedRound(e.target.value)}
            sx={{ minWidth: 220, mb: 1 }}
          >
            {rounds.map((r) => (
              <MenuItem key={r.id} value={r.id}>
                {r.name} ({r.roundType})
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
                                onClick={() => openDecisionDialog(c, 'SELECTED')}
                              >
                                Select
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<CancelOutlined fontSize="small" />}
                                onClick={() => openDecisionDialog(c, 'REJECTED')}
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
      ) : roundRankings.length === 0 ? (
        <EmptyState
          icon={<EmojiEvents />}
          title="No scores for this round yet"
          description="Scores appear here once interviewers submit their sessions for the selected round."
        />
      ) : (
        <Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1.5,
              mb: 2,
              p: 1.5,
              borderRadius: 2,
              bgcolor: tokens.bg,
              border: `1px solid ${tokens.border}`,
            }}
          >
            <Typography variant="body2" fontWeight={600} sx={{ mr: 1 }}>
              Auto-Shortlist:
            </Typography>
            <TextField
              label="Min Score (%)"
              type="number"
              size="small"
              placeholder={String(rounds.find((r) => r.id === selectedRound)?.cutoffScore ?? 0)}
              value={autoMinScore}
              onChange={(e) => setAutoMinScore(e.target.value)}
              sx={{ width: 130 }}
            />
            <TextField
              label="Top N (optional)"
              type="number"
              size="small"
              placeholder="e.g. 10"
              value={autoTopN}
              onChange={(e) => setAutoTopN(e.target.value)}
              sx={{ width: 140 }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={autoRejectRemaining}
                  onChange={(e) => setAutoRejectRemaining(e.target.checked)}
                />
              }
              label={<Typography variant="caption">Eliminate &amp; email others</Typography>}
            />
            <Button
              size="small"
              variant="contained"
              disabled={shortlisting}
              onClick={handleAutoShortlist}
            >
              {shortlisting ? 'Processing...' : 'Run Auto-Shortlist'}
            </Button>
          </Box>

          {selectedForShortlist.length > 0 && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, p: 1.5, borderRadius: 2, bgcolor: tokens.muted, border: `1px solid ${tokens.border}` }}>
              <Typography variant="body2" fontWeight={600}>
                {selectedForShortlist.length} candidate(s) selected for shortlisting
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button size="small" variant="outlined" disabled={shortlisting} onClick={() => handleShortlistSelected(false)}>
                  Shortlist Only
                </Button>
                <Button size="small" variant="contained" disabled={shortlisting} onClick={() => handleShortlistSelected(true)}>
                  Shortlist &amp; Queue Email
                </Button>
              </Box>
            </Box>
          )}
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell width={44} />
                  <TableCell width={80}>Rank</TableCell>
                  <TableCell>Candidate</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Shortlist Status</TableCell>
                  <TableCell align="right">Round Score</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {roundPg.pagedItems.map((r) => {
                  const medalColor = r.rank <= 3 ? MEDAL_COLORS[r.rank - 1] : null;
                  const isChecked = selectedForShortlist.includes(r.candidateId);
                  return (
                    <TableRow key={r.candidateId}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          size="small"
                          checked={isChecked}
                          onChange={() => toggleShortlistSelection(r.candidateId)}
                        />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontWeight: 700 }}>
                          {medalColor && <EmojiEvents sx={{ fontSize: 16, color: medalColor }} />}
                          #{r.rank}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>{r.fullName}</Typography>
                      </TableCell>
                      <TableCell>{r.email}</TableCell>
                      <TableCell>
                        <StatusBadge
                          label={r.shortlisted ? 'Shortlisted' : 'Pending'}
                          variant={r.shortlisted ? 'success' : 'neutral'}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        {r.roundScore.toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <DataPagination
              count={roundPg.totalCount}
              page={roundPg.page}
              rowsPerPage={roundPg.rowsPerPage}
              onPageChange={roundPg.setPage}
              onRowsPerPageChange={roundPg.setRowsPerPage}
            />
          </TableContainer>
        </Box>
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
                  Queue email notification to {decisionTarget?.email}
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
