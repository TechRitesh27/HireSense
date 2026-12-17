import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Card, CardContent, Chip,
  Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, MenuItem,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography,
} from '@mui/material';
import { EmojiEvents, PersonAdd, Refresh, Search, WorkspacePremium } from '@mui/icons-material';
import AdminLayout from '../../components/AdminLayout';
import { PageLoader, DataPagination, usePagination } from '../../components/ui';
import { getGlobalTalentLeaderboard } from '../../api/reputationApi';
import { getHiringDrives } from '../../api/hiringDriveApi';
import { createCandidate } from '../../api/candidateApi';
import { tokens } from '../../theme/theme';

const MEDAL_COLORS = ['#d97706', '#64748b', '#b45309'];

function AdminTalentLeaderboardPage() {
  const [candidates, setCandidates] = useState([]);
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const leaderboardPg = usePagination(candidates, 10);
  const [search, setSearch] = useState('');
  const [minPoints, setMinPoints] = useState('0');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Invite to Drive dialog
  const [inviteTarget, setInviteTarget] = useState(null);
  const [targetDriveId, setTargetDriveId] = useState('');
  const [inviting, setInviting] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [lbRes, driveRes] = await Promise.all([
        getGlobalTalentLeaderboard(search.trim(), Number(minPoints) || 0),
        drives.length === 0 ? getHiringDrives().catch(() => ({ data: [] })) : Promise.resolve({ data: drives }),
      ]);
      setCandidates(lbRes.data || []);
      if (drives.length === 0) {
        const dList = (driveRes.data || []).filter((d) => d.status === 'ACTIVE');
        setDrives(dList);
        if (dList.length > 0) setTargetDriveId(dList[0].id);
      }
    } catch {
      setError('Failed to load Global Talent Leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [search, minPoints, drives]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const handleInviteToDrive = async () => {
    if (!inviteTarget || !targetDriveId) return;
    setInviting(true);
    setError('');
    try {
      await createCandidate(targetDriveId, {
        fullName: inviteTarget.fullName,
        email: inviteTarget.email,
        collegeName: inviteTarget.collegeName || '',
        experienceType: inviteTarget.experienceType || 'FRESHER',
        experienceYears: inviteTarget.experienceYears || 0,
        currentCompany: inviteTarget.currentCompany || '',
        currentRole: inviteTarget.currentRole || '',
        resumeUrl: inviteTarget.resumeUrl || '',
      });
      setSuccess(`Added ${inviteTarget.fullName} to the selected hiring drive.`);
      setInviteTarget(null);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data || 'Could not add candidate (they may already be in this drive).');
    } finally {
      setInviting(false);
    }
  };

  return (
    <AdminLayout>
      <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Global Talent Leaderboard</Typography>
          <Typography variant="body2" color="text.secondary">
            Discover top-performing candidates across the HireFlow network ranked by verified round clears, scores, and skill mastery.
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<Refresh />} onClick={loadLeaderboard}>
          Refresh
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* Filters */}
      <Card variant="outlined" sx={{ mb: 2.5 }}>
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 }, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search by name, skill (e.g. Java), role, college..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: 280, flex: 1 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            size="small"
            label="Minimum Points"
            value={minPoints}
            onChange={(e) => setMinPoints(e.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="0">All Candidates</MenuItem>
            <MenuItem value="50">50+ Points</MenuItem>
            <MenuItem value="150">150+ Points</MenuItem>
            <MenuItem value="300">300+ Points</MenuItem>
          </TextField>
        </CardContent>
      </Card>

      {loading ? (
        <PageLoader variant="table" message="Loading global talent leaderboard..." />
      ) : candidates.length === 0 ? (
        <Alert severity="info">
          No opted-in candidates match your filters yet. Candidates appear here once they enable &ldquo;Verified Cross-Drive Track Record&rdquo; in their profile.
        </Alert>
      ) : (
        <TableContainer component={Card} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell width={75}>Rank</TableCell>
                <TableCell>Candidate</TableCell>
                <TableCell align="center">Global Points</TableCell>
                <TableCell>Achievement Medals</TableCell>
                <TableCell>Verified Skills</TableCell>
                <TableCell align="center">Track Record</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {leaderboardPg.pagedItems.map((c) => {
                const medalColor = c.rank <= 3 ? MEDAL_COLORS[c.rank - 1] : null;
                return (
                  <TableRow key={c.email}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontWeight: 700 }}>
                        {medalColor && <EmojiEvents sx={{ fontSize: 17, color: medalColor }} />}
                        #{c.rank}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                        <Avatar sx={{ width: 30, height: 30, fontSize: 12, bgcolor: tokens.primary, color: '#fff' }}>
                          {c.fullName?.[0]?.toUpperCase() || '?'}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={600}>{c.fullName}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {c.currentRole
                              ? `${c.currentRole}${c.currentCompany ? ` @ ${c.currentCompany}` : ''}`
                              : c.collegeName || c.experienceType}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        icon={<WorkspacePremium fontSize="small" />}
                        label={`${c.totalPoints} pts`}
                        color="primary"
                        size="small"
                        sx={{ fontWeight: 700 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                        {c.medals?.length > 0 ? (
                          c.medals.map((m) => (
                            <Tooltip key={m.code} title={m.description}>
                              <Chip label={m.title} size="small" color={m.tier || 'default'} variant="outlined" />
                            </Tooltip>
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">Building track record</Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                        {c.verifiedSkills?.length > 0 ? (
                          c.verifiedSkills.slice(0, 4).map((s) => (
                            <Chip key={s} label={s} size="small" variant="outlined" />
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">—</Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="caption" fontWeight={600} sx={{ display: 'block' }}>
                        Avg {c.averageScore}% · Best {c.bestScore}%
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {c.roundsCleared}/{c.roundsEvaluated} rounds cleared
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<PersonAdd fontSize="small" />}
                        disabled={drives.length === 0}
                        onClick={() => setInviteTarget(c)}
                      >
                        Invite to Drive
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <DataPagination
            count={leaderboardPg.totalCount}
            page={leaderboardPg.page}
            rowsPerPage={leaderboardPg.rowsPerPage}
            onPageChange={leaderboardPg.setPage}
            onRowsPerPageChange={leaderboardPg.setRowsPerPage}
          />
        </TableContainer>
      )}

      {/* Invite to Hiring Drive Dialog */}
      <Dialog open={Boolean(inviteTarget)} onClose={() => !inviting && setInviteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Invite to Hiring Drive</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Add <b>{inviteTarget?.fullName}</b> ({inviteTarget?.totalPoints} global pts) directly to one of your active hiring drives:
            </Typography>
            <TextField
              select
              label="Select Active Drive"
              size="small"
              fullWidth
              value={targetDriveId}
              onChange={(e) => setTargetDriveId(e.target.value)}
            >
              {drives.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.title}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setInviteTarget(null)} disabled={inviting}>Cancel</Button>
          <Button variant="contained" disabled={inviting || !targetDriveId} onClick={handleInviteToDrive}>
            {inviting ? 'Adding...' : 'Add to Drive'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminTalentLeaderboardPage;
