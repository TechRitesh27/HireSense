import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Typography, Card, CardContent, CardHeader,
  Chip, Stack, Divider, CircularProgress, Alert, LinearProgress,
  Breadcrumbs, Link, Grid, Tabs, Tab,
} from '@mui/material';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { getCandidateProfile } from '../../api/resumeApi';
import { getCandidateWorkflowHint, getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ pt: 3 }}>{children}</Box> : null;
}

function AdminCandidateDetailPage() {
  const { candidateId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Candidate name may be passed via navigation state for breadcrumb
  const candidateName = location.state?.candidateName || 'Candidate';
  const hiringDriveId = location.state?.hiringDriveId;

  const [tab, setTab] = useState(0);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Load automatically parsed profile
  const fetchProfile = useCallback(async () => {
    try {
      setProfileLoading(true);
      const res = await getCandidateProfile(candidateId);
      setProfile(res.data);
    } catch {
      // Auto-parse may still be running in the background
    } finally {
      setProfileLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  return (
    <AdminLayout>
      <Breadcrumbs sx={{ mb: 2 }}>
        <Link component="button" variant="body2" underline="hover" onClick={() => navigate('/admin/hiring-drives')}>
          Hiring Drives
        </Link>
        {hiringDriveId && (
          <Link
            component="button"
            variant="body2"
            underline="hover"
            onClick={() => navigate(`/admin/hiring-drives/${hiringDriveId}/candidates`)}
          >
            Candidates
          </Link>
        )}
        <Typography variant="body2" color="text.primary">{candidateName}</Typography>
      </Breadcrumbs>

      <Typography variant="h5" sx={{ mb: 1 }}>{candidateName}</Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
        Workflow: {getCandidateWorkflowLabel('IMPORTED')} · {getCandidateWorkflowHint('IMPORTED')}
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Resume Profile" />
        <Tab label="Session Questions" />
      </Tabs>

      {/* ── Tab 0: Resume Profile & ATS Score ── */}
      <TabPanel value={tab} index={0}>
        {profileLoading && !profile ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}><CircularProgress /></Box>
        ) : profile ? (
          <Grid container spacing={3}>
            {/* ATS / JD Match Score */}
            <Grid item xs={12}>
              <Card variant="outlined">
                <CardHeader
                  title="ATS & Job Description Match"
                  titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                  action={
                    <Chip
                      label={`Status: ${profile.status}`}
                      color={profile.status === 'PARSED' ? 'success' : 'error'}
                      size="small"
                      sx={{ mr: 1, mt: 0.5 }}
                    />
                  }
                />
                <Divider />
                <CardContent>
                  {profile.jdMatchScore != null ? (
                    <Box sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="body2" fontWeight={600}>
                          ATS / JD Match Score
                        </Typography>
                        <Chip
                          label={`${profile.jdMatchScore}% Match`}
                          color={profile.jdMatchScore >= 70 ? 'success' : profile.jdMatchScore >= 40 ? 'warning' : 'error'}
                          size="small"
                        />
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={profile.jdMatchScore}
                        color={profile.jdMatchScore >= 70 ? 'success' : profile.jdMatchScore >= 40 ? 'warning' : 'error'}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                    </Box>
                  ) : (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      ATS score is computed when the hiring drive specifies required skills.
                    </Typography>
                  )}

                  <Grid container spacing={2}>
                    <Grid item xs={12} md={6}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                        Matched Skills
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {profile.matchedSkills?.length > 0 ? (
                          profile.matchedSkills.map((s) => (
                            <Chip key={s} label={s} size="small" color="success" variant="outlined" />
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">None</Typography>
                        )}
                      </Box>
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                        Missing Skills
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {profile.missingSkills?.length > 0 ? (
                          profile.missingSkills.map((s) => (
                            <Chip key={s} label={s} size="small" color="error" variant="outlined" />
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">None</Typography>
                        )}
                      </Box>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            {/* Skills */}
            <Grid item xs={12} md={5}>
              <Card variant="outlined">
                <CardHeader title="Skills & Technologies" titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }} />
                <Divider />
                <CardContent>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                    Primary Skills
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
                    {profile.primarySkills?.length > 0 ? (
                      profile.primarySkills.map((skill) => (
                        <Chip key={skill} label={skill} size="small" variant="outlined" color="primary" />
                      ))
                    ) : (
                      <Typography variant="body2" color="text.secondary">No primary skills extracted.</Typography>
                    )}
                  </Box>

                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                    Secondary Skills
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                    {profile.secondarySkills?.length > 0 ? (
                      profile.secondarySkills.map((skill) => (
                        <Chip key={skill} label={skill} size="small" variant="outlined" />
                      ))
                    ) : (
                      <Typography variant="body2" color="text.secondary">No secondary skills extracted.</Typography>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>

            {/* Projects */}
            <Grid item xs={12} md={7}>
              <Card variant="outlined">
                <CardHeader title="Projects" titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }} />
                <Divider />
                <CardContent>
                  {profile.projects?.length > 0 ? (
                    <Stack spacing={2}>
                      {profile.projects.map((project) => (
                        <Box key={project.id || project.projectName}>
                          <Typography fontWeight={600}>{project.projectName}</Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                            {project.description}
                          </Typography>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                            {project.techStack?.split(',').filter((t) => t.trim()).map((t) => (
                              <Chip key={t} label={t.trim()} size="small" sx={{ fontSize: '0.7rem' }} />
                            ))}
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">No projects extracted from resume.</Typography>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        ) : (
          <Alert severity="info" sx={{ mt: 2 }}>
            Resume intelligence and ATS score are generated automatically in the background after application submission. Refresh in a few seconds if it is still processing.
          </Alert>
        )}
      </TabPanel>

      {/* ── Tab 1: Session Questions ── */}
      <TabPanel value={tab} index={1}>
        <Alert severity="info" sx={{ mb: 2 }}>
          Questions are generated when the interviewer starts an interview session for this candidate.
        </Alert>
        <Typography variant="body2" color="text.secondary">
          The interviewer selects the difficulty level and number of questions at the moment the session begins,
          and the questions appear inside the active interview session view.
        </Typography>
      </TabPanel>
    </AdminLayout>
  );
}

export default AdminCandidateDetailPage;
