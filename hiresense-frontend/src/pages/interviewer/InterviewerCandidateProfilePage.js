import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Card, CardContent, CardHeader, Chip, Stack,
  Divider, Alert, Grid, Button,
} from '@mui/material';
import { ArrowBack } from '@mui/icons-material';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import InterviewerLayout from '../../components/InterviewerLayout';
import { PageLoader } from '../../components/ui';
import { getCandidateProfile } from '../../api/resumeApi';
import { getCandidateWorkflowHint, getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';

function InterviewerCandidateProfilePage() {
  const { candidateId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const candidateName = location.state?.candidateName || 'Candidate';

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await getCandidateProfile(candidateId);
        setProfile(res.data);
      } catch (err) {
        setError(
          err.response?.status === 404
            ? 'Resume has not been parsed yet. Ask the admin to parse the resume first.'
            : 'Failed to load profile.'
        );
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [candidateId]);

  return (
    <InterviewerLayout>
      <Button
        startIcon={<ArrowBack />}
        size="small"
        onClick={() => navigate('/interviewer/assignments')}
        sx={{ mb: 2 }}
      >
        Back to Assignments
      </Button>

      <Box sx={{ mb: 3 }}>
        <Typography variant="h5">{candidateName}</Typography>
        <Typography variant="body2" color="text.secondary">Resume Profile</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
          Workflow: {getCandidateWorkflowLabel('ASSIGNED')} · {getCandidateWorkflowHint('ASSIGNED')}
        </Typography>
      </Box>

      {error && <Alert severity="warning" sx={{ mb: 2 }}>{error}</Alert>}

      {loading ? (
        <PageLoader variant="detail" message="Loading candidate profile..." />
      ) : profile ? (
        <Grid container spacing={3}>
          {/* Status + Skills */}
          <Grid item xs={12} md={5}>
            <Card variant="outlined">
              <CardHeader
                title="Skills & Technologies"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                action={
                  <Chip
                    label={profile.status}
                    color={profile.status === 'PARSED' ? 'success' : 'default'}
                    size="small"
                  />
                }
              />
              <Divider />
              <CardContent>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                  Primary Skills
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
                  {(profile.primarySkills?.length > 0 ? profile.primarySkills : (Array.isArray(profile.skills) ? profile.skills : [])).length > 0 ? (
                    (profile.primarySkills?.length > 0 ? profile.primarySkills : profile.skills).map((skill) => (
                      <Chip key={String(skill)} label={String(skill).trim()} size="small" variant="outlined" color="primary" />
                    ))
                  ) : (
                    <Typography variant="body2" color="text.secondary">No primary skills found.</Typography>
                  )}
                </Box>

                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                  Secondary Skills
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {profile.secondarySkills?.length > 0 ? (
                    profile.secondarySkills.map((skill) => (
                      <Chip key={String(skill)} label={String(skill).trim()} size="small" variant="outlined" />
                    ))
                  ) : (
                    <Typography variant="body2" color="text.secondary">No secondary skills found.</Typography>
                  )}
                </Box>
                {profile.parsedAt && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
                    Parsed: {new Date(profile.parsedAt).toLocaleString()}
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>

          {/* Projects */}
          <Grid item xs={12} md={7}>
            <Card variant="outlined">
              <CardHeader
                title="Projects"
                titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              />
              <Divider />
              <CardContent>
                {profile.projects?.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No projects found.</Typography>
                ) : (
                  <Stack spacing={2.5}>
                    {profile.projects?.map((project) => (
                      <Box key={project.id}>
                        <Typography fontWeight={600}>{project.projectName}</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
                          {project.description}
                        </Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {project.techStack?.split(',').map((t) => (
                            <Chip key={t} label={t.trim()} size="small" sx={{ fontSize: '0.7rem' }} />
                          ))}
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      ) : null}
    </InterviewerLayout>
  );
}

export default InterviewerCandidateProfilePage;
