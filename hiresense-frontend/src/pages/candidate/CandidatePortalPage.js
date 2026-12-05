import React, { useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  CircularProgress,
  Alert,
  Stack,
  Chip,
} from '@mui/material';
import { Code, OpenInNew, WorkOutline } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import { PageHeader, StatusBadge, EmptyState } from '../../components/ui';
import { getMyApplications, getOpenDrives } from '../../api/candidatePortalApi';
import { getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';

const STATUS_BADGE_VARIANT = {
  IMPORTED: 'neutral',
  ASSIGNED: 'info',
  INTERVIEW_IN_PROGRESS: 'warning',
  INTERVIEW_COMPLETED: 'info',
  SELECTED: 'success',
  REJECTED: 'error',
};

function CandidatePortalPage() {
  const navigate = useNavigate();
  const [applications, setApplications] = useState([]);
  const [openDrives, setOpenDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [appRes, drivesRes] = await Promise.all([
          getMyApplications(),
          getOpenDrives(),
        ]);
        setApplications(appRes.data);
        setOpenDrives(drivesRes.data);
      } catch {
        setError('Failed to load your candidate portal.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <CandidateLayout>
      <PageHeader
        title="My Applications & Assessments"
        subtitle="Track your hiring progress, take assigned MCQ & coding tests, and browse open drives."
      />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}><CircularProgress /></Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {/* Applications */}
          <Box>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              Your Applications ({applications.length})
            </Typography>
            {applications.length === 0 ? (
              <EmptyState
                icon={<WorkOutline />}
                title="No applications yet"
                description="Apply to any open hiring drive below using your registered email address."
              />
            ) : (
              <Grid container spacing={2}>
                {applications.map((app) => (
                  <Grid item xs={12} md={6} key={app.candidateId}>
                    <Card sx={{ height: '100%' }}>
                      <CardContent sx={{ p: 2.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                          <Box>
                            <Typography variant="caption" color="text.secondary">
                              {app.companyName}
                            </Typography>
                            <Typography variant="h6" fontWeight={700}>
                              {app.driveTitle}
                            </Typography>
                          </Box>
                          <StatusBadge
                            label={getCandidateWorkflowLabel(app.status)}
                            variant={STATUS_BADGE_VARIANT[app.status] || 'neutral'}
                          />
                        </Box>

                        {app.decisionNotes && (
                          <Alert severity={app.status === 'SELECTED' ? 'success' : 'info'} sx={{ my: 1.5 }}>
                            {app.decisionNotes}
                          </Alert>
                        )}

                        {app.assessments?.length > 0 && (
                          <Box sx={{ mt: 2 }}>
                            <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                              ONLINE ASSESSMENTS (MCQ &amp; CODING)
                            </Typography>
                            <Stack spacing={1}>
                              {app.assessments.map((a) => (
                                <Box
                                  key={a.roundId}
                                  sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    p: 1.25,
                                    borderRadius: 2,
                                    border: '1px solid #e4e4e7',
                                  }}
                                >
                                  <Box>
                                    <Typography variant="body2" fontWeight={600}>{a.title}</Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      {a.roundName} · {a.durationMinutes} min
                                    </Typography>
                                  </Box>
                                  {a.submitted ? (
                                    <StatusBadge label={`Submitted (${a.mcqScore ?? 0}%)`} variant="success" />
                                  ) : (
                                    <Button
                                      size="small"
                                      variant="contained"
                                      startIcon={<Code fontSize="small" />}
                                      onClick={() => navigate(`/candidate/assessments/${a.roundId}`)}
                                    >
                                      Start Test
                                    </Button>
                                  )}
                                </Box>
                              ))}
                            </Stack>
                          </Box>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </Box>

          {/* Open Drives */}
          <Box>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
              Open Hiring Drives ({openDrives.length})
            </Typography>
            <Grid container spacing={2}>
              {openDrives.map((d) => (
                <Grid item xs={12} sm={6} md={4} key={d.hiringDriveId}>
                  <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <CardContent sx={{ flex: 1, p: 2.5 }}>
                      <Typography variant="caption" color="text.secondary">{d.companyName}</Typography>
                      <Typography variant="subtitle1" fontWeight={700} gutterBottom>{d.title}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        {d.description || d.jobDescription || 'Active technical hiring drive'}
                      </Typography>
                      {d.requiredSkills && (
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          {d.requiredSkills.split(',').slice(0, 4).map((s) => (
                            <Chip key={s.trim()} label={s.trim()} size="small" variant="outlined" />
                          ))}
                        </Box>
                      )}
                    </CardContent>
                    <CardActions sx={{ px: 2.5, pb: 2.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        endIcon={<OpenInNew fontSize="small" />}
                        onClick={() => navigate(`/apply/${d.publicSlug}`)}
                      >
                        Apply Now
                      </Button>
                    </CardActions>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>
        </Box>
      )}
    </CandidateLayout>
  );
}

export default CandidatePortalPage;
