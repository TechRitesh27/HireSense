import React, { useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Alert,
  Breadcrumbs,
  Link,
  Button,
  Divider,
  LinearProgress,
} from '@mui/material';
import {
  Insights,
  PeopleAlt,
  PendingActions,
  CheckCircleOutline,
  WarningAmber,
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { PageHeader, StatusBadge, EmptyState } from '../../components/ui';
import { getDriveOperations } from '../../api/hiringDriveApi';
import { tokens } from '../../theme/theme';

function StatCard({ label, value, helper }) {
  return (
    <Card>
      <CardContent sx={{ p: 2.5 }}>
        <Typography variant="caption" sx={{ color: tokens.textSecondary, fontWeight: 500 }}>
          {label}
        </Typography>
        <Typography variant="h4" sx={{ mt: 0.5, fontVariantNumeric: 'tabular-nums' }}>
          {value}
        </Typography>
        {helper && (
          <Typography variant="caption" sx={{ color: tokens.textSecondary, mt: 0.5, display: 'block' }}>
            {helper}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

function AdminDriveOperationsPage() {
  const { hiringDriveId } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await getDriveOperations(hiringDriveId);
        setData(res.data);
      } catch {
        setError('Failed to load drive operations data.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [hiringDriveId]);

  return (
    <AdminLayout>
      <Breadcrumbs sx={{ mb: 2 }}>
        <Link component="button" variant="body2" underline="hover" onClick={() => navigate('/admin/hiring-drives')}>
          Hiring Drives
        </Link>
        <Link component="button" variant="body2" underline="hover" onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/candidates`)}>
          Candidates
        </Link>
        <Typography variant="body2" color="text.primary">Operations</Typography>
      </Breadcrumbs>

      <PageHeader
        title={data ? `${data.hiringDriveTitle} — Operations` : 'Drive Operations'}
        subtitle="Real-time interview pipeline visibility, pending actions, and interviewer workload balance."
        actions={
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/candidates`)}>
              Manage Candidates
            </Button>
            <Button variant="contained" onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/rankings`)}>
              View Leaderboard
            </Button>
          </Box>
        }
      />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>
      ) : data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Top KPI Row */}
          <Grid container spacing={2}>
            <Grid item xs={6} sm={3}>
              <StatCard label="Total Candidates" value={data.totalCandidates} helper={`${data.importedCount} awaiting assignment`} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <StatCard label="In Interview Pipeline" value={data.assignedCount + data.inProgressCount} helper={`${data.inProgressCount} currently in progress`} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <StatCard label="Sessions Pending" value={data.pendingSessionsCount + data.inProgressSessionsCount} helper={`${data.completedSessionsCount} of ${data.totalSessions} completed`} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <StatCard label="Decisions Made" value={data.selectedCount + data.rejectedCount} helper={`${data.selectedCount} selected · ${data.rejectedCount} rejected`} />
            </Grid>
          </Grid>

          {/* Pipeline Funnel Breakdown */}
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <Insights fontSize="small" />
                <Typography variant="subtitle1" fontWeight={600}>Candidate Pipeline Breakdown</Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                <StatusBadge label={`Imported: ${data.importedCount}`} variant="neutral" />
                <StatusBadge label={`Assigned: ${data.assignedCount}`} variant="info" />
                <StatusBadge label={`In Progress: ${data.inProgressCount}`} variant="warning" />
                <StatusBadge label={`Completed: ${data.completedCount}`} variant="info" />
                <StatusBadge label={`Selected: ${data.selectedCount}`} variant="success" />
                <StatusBadge label={`Rejected: ${data.rejectedCount}`} variant="error" />
              </Box>
              {data.totalSessions > 0 && (
                <Box sx={{ mt: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                    <Typography variant="caption" color="text.secondary">Session Completion Rate</Typography>
                    <Typography variant="caption" fontWeight={600}>
                      {Math.round((data.completedSessionsCount / data.totalSessions) * 100)}%
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={(data.completedSessionsCount / data.totalSessions) * 100}
                    sx={{ height: 6, borderRadius: 3, bgcolor: tokens.muted }}
                  />
                </Box>
              )}
            </CardContent>
          </Card>

          <Grid container spacing={3}>
            {/* Interviewer Workload */}
            <Grid item xs={12} lg={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <PeopleAlt fontSize="small" />
                    <Typography variant="subtitle1" fontWeight={600}>Interviewer Workload</Typography>
                  </Box>
                  {data.interviewerWorkloads.length === 0 ? (
                    <EmptyState
                      title="No interviewers assigned yet"
                      description="Assign interviewers to candidates to track workload distribution and average scores."
                    />
                  ) : (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Interviewer</TableCell>
                            <TableCell align="center">Pending</TableCell>
                            <TableCell align="center">Active</TableCell>
                            <TableCell align="center">Done</TableCell>
                            <TableCell align="right">Avg Score</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {data.interviewerWorkloads.map((w) => (
                            <TableRow key={w.interviewerId}>
                              <TableCell>
                                <Typography variant="body2" fontWeight={500}>{w.interviewerName}</Typography>
                                <Typography variant="caption" color="text.secondary">{w.interviewerEmail}</Typography>
                              </TableCell>
                              <TableCell align="center">{w.pendingCount}</TableCell>
                              <TableCell align="center">{w.inProgressCount}</TableCell>
                              <TableCell align="center">{w.completedCount}</TableCell>
                              <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                                {w.averageScoreGiven !== null ? `${w.averageScoreGiven.toFixed(1)}%` : '—'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Pending Actions / Bottlenecks */}
            <Grid item xs={12} lg={6}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <PendingActions fontSize="small" />
                    <Typography variant="subtitle1" fontWeight={600}>Pending Sessions & Bottlenecks</Typography>
                  </Box>
                  {data.pendingSessions.length === 0 && data.unassignedCandidates.length === 0 ? (
                    <EmptyState
                      icon={<CheckCircleOutline />}
                      title="No pending bottlenecks"
                      description="All imported candidates are assigned and all interview sessions have been submitted."
                    />
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {data.unassignedCandidates.length > 0 && (
                        <Alert severity="warning" icon={<WarningAmber fontSize="small" />}>
                          <b>{data.unassignedCandidates.length}</b> candidate(s) are still in <b>IMPORTED</b> status and need interviewer assignment.
                        </Alert>
                      )}
                      {data.pendingSessions.length > 0 && (
                        <TableContainer>
                          <Table size="small">
                            <TableHead>
                              <TableRow>
                                <TableCell>Candidate</TableCell>
                                <TableCell>Round</TableCell>
                                <TableCell>Interviewer</TableCell>
                                <TableCell>Status</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {data.pendingSessions.slice(0, 10).map((s) => (
                                <TableRow key={s.sessionId}>
                                  <TableCell>{s.candidateName}</TableCell>
                                  <TableCell>{s.roundName}</TableCell>
                                  <TableCell>{s.interviewerName}</TableCell>
                                  <TableCell>
                                    <StatusBadge
                                      label={s.status === 'IN_PROGRESS' ? 'In Progress' : 'Pending'}
                                      variant={s.status === 'IN_PROGRESS' ? 'warning' : 'neutral'}
                                    />
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )}
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      )}
    </AdminLayout>
  );
}

export default AdminDriveOperationsPage;
