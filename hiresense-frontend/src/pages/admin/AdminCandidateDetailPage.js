import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Typography, Card, CardContent, CardHeader, Button,
  Chip, Stack, Divider, CircularProgress, Alert, LinearProgress,
  Grid, Tabs, Tab,
} from '@mui/material';
import { Restore, Description, Email, Phone, School, WorkOutline, ArrowBack } from '@mui/icons-material';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import AdminOffersAndBgvTab from '../../components/admin/AdminOffersAndBgvTab';
import { DriveNavHeader, ResumePreviewDialog, BarChartCard } from '../../components/ui';
import { getCandidateProfile } from '../../api/resumeApi';
import { getCandidateHistory, reopenCandidate } from '../../api/candidateApi';
import { getAdminAiInterviewTranscripts } from '../../api/aiInterviewApi';
import { getCandidateWorkflowHint, getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ pt: 3 }}>{children}</Box> : null;
}

function AdminCandidateDetailPage() {
  const { candidateId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  // Candidate name may be passed via navigation state for breadcrumb
  const candidateName = location.state?.candidateName || 'Candidate';
  const hiringDriveId = location.state?.hiringDriveId;

  const [tab, setTab] = useState(location.state?.initialTab ?? 0);
  const [profile, setProfile] = useState(null);
  const [history, setHistory] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [resumeOpen, setResumeOpen] = useState(false);
  const [aiTranscripts, setAiTranscripts] = useState([]);

  // Load automatically parsed profile + round history
  const fetchProfile = useCallback(async () => {
    try {
      setProfileLoading(true);
      const [profRes, histRes, aiRes] = await Promise.all([
        getCandidateProfile(candidateId).catch(() => ({ data: null })),
        hiringDriveId ? getCandidateHistory(hiringDriveId, candidateId).catch(() => ({ data: null })) : Promise.resolve({ data: null }),
        hiringDriveId ? getAdminAiInterviewTranscripts(hiringDriveId, candidateId).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      ]);
      setProfile(profRes.data);
      setHistory(histRes.data);
      setAiTranscripts(aiRes.data || []);
    } finally {
      setProfileLoading(false);
    }
  }, [candidateId, hiringDriveId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleReopen = async () => {
    if (!hiringDriveId) return;
    setReopening(true);
    setActionMessage('');
    try {
      await reopenCandidate(hiringDriveId, candidateId, 'IMPORTED', 'Reopened from Candidate Detail');
      setActionMessage('Candidate reopened to Imported status.');
      await fetchProfile();
    } catch (err) {
      setActionMessage(err.response?.data?.message || err.response?.data || 'Failed to reopen candidate.');
    } finally {
      setReopening(false);
    }
  };

  const currentStatus = history?.status || 'IMPORTED';
  const displayName = history?.fullName || candidateName;

  const skillChartData = (history?.skillBreakdown || []).map((s) => ({
    label: `${s.skill} (${s.goodCount}G · ${s.averageCount}A · ${s.poorCount}P)`,
    value: s.scorePct,
  }));

  return (
    <AdminLayout>
      <DriveNavHeader hiringDriveId={hiringDriveId} activeTab="candidates" extraCrumb={displayName} />

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 1.5 }}>
        <Box>
          <Typography variant="h5" sx={{ mb: 0.5 }}>{displayName}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Workflow: {getCandidateWorkflowLabel(currentStatus)} · {getCandidateWorkflowHint(currentStatus)}
          </Typography>
          {history?.rounds?.some((r) => r.score != null) && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
              {history.rounds
                .filter((r) => r.score != null)
                .map((r) => (
                  <Chip
                    key={r.roundId}
                    size="small"
                    variant="outlined"
                    color={r.outcome === 'PASSED' ? 'success' : r.outcome === 'BELOW_CUTOFF' || r.outcome === 'FAILED' ? 'error' : 'info'}
                    label={`${r.roundName}: ${r.score}% (${r.outcome})`}
                  />
                ))}
            </Stack>
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<ArrowBack fontSize="small" />}
            onClick={() => (hiringDriveId ? navigate(`/admin/hiring-drives/${hiringDriveId}/candidates`) : navigate(-1))}
          >
            Back
          </Button>
          {history?.resumeUrl && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<Description fontSize="small" />}
              onClick={() => setResumeOpen(true)}
            >
              View Resume
            </Button>
          )}
          {currentStatus === 'REJECTED' && hiringDriveId && (
            <Button
              variant="outlined"
              color="warning"
              size="small"
              startIcon={<Restore fontSize="small" />}
              disabled={reopening}
              onClick={handleReopen}
            >
              {reopening ? 'Reopening...' : 'Reopen Candidate'}
            </Button>
          )}
        </Box>
      </Box>
      {actionMessage && (
        <Alert severity="info" sx={{ mb: 2 }} onClose={() => setActionMessage('')}>
          {actionMessage}
        </Alert>
      )}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Resume Profile & ATS" />
        <Tab label="Round History" />
        <Tab label="Session Questions" />
        <Tab label="Offers & BGV" />
      </Tabs>

      {/* ── Tab 0: Personal Details + Work Experience + Skill Bar Chart + Resume Profile & ATS ── */}
      <TabPanel value={tab} index={0}>
        {history && (
          <Card variant="outlined" sx={{ mb: 3 }}>
            <CardHeader
              title="Personal & Profile Details"
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              action={
                <Chip
                  label={history.experienceType === 'EXPERIENCED' ? 'Experienced' : 'Fresher / Student'}
                  size="small"
                  variant="outlined"
                  sx={{ mr: 1, mt: 0.5 }}
                />
              }
            />
            <Divider />
            <CardContent>
              <Grid container spacing={2.5}>
                <Grid item xs={12} md={4}>
                  <Stack spacing={1}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Email fontSize="small" color="action" />
                      <Typography variant="body2">{history.email || '—'}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Phone fontSize="small" color="action" />
                      <Typography variant="body2">{history.phone || '—'}</Typography>
                    </Box>
                  </Stack>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                    <School fontSize="small" color="action" sx={{ mt: 0.25 }} />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {history.collegeName || 'College not specified'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {[history.degree, history.branch, history.graduationYear].filter(Boolean).join(' · ') || 'Degree details not provided'}
                      </Typography>
                    </Box>
                  </Box>
                </Grid>
                <Grid item xs={12} md={4}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                    <WorkOutline fontSize="small" color="action" sx={{ mt: 0.25 }} />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>
                        {history.currentRole ? `${history.currentRole}${history.currentCompany ? ` @ ${history.currentCompany}` : ''}` : 'No current role'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {history.experienceYears != null ? `${history.experienceYears} yr(s) experience` : 'Experience not specified'}
                      </Typography>
                    </Box>
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        )}

        {history?.crossDriveShowcase && (
          <Card variant="outlined" sx={{ mb: 3, borderColor: 'primary.light' }}>
            <CardHeader
              title="Verified Cross-Drive Track Record"
              subheader="Candidate opted in to share verified performance across previous hiring drives."
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              action={
                <Chip
                  label={`Avg ${history.crossDriveShowcase.averageScore}% · Best ${history.crossDriveShowcase.bestScore}%`}
                  color="primary"
                  size="small"
                  sx={{ mr: 1, mt: 0.5 }}
                />
              }
            />
            <Divider />
            <CardContent>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: history.crossDriveShowcase.highlights?.length || history.globalReputation?.medals?.length ? 2 : 0 }}>
                {history.globalReputation?.globalRank && (
                  <Chip size="small" color="warning" label={`Global Rank #${history.globalReputation.globalRank}`} sx={{ fontWeight: 700 }} />
                )}
                {history.globalReputation?.totalPoints != null && (
                  <Chip size="small" color="primary" label={`${history.globalReputation.totalPoints} Global Pts`} sx={{ fontWeight: 700 }} />
                )}
                <Chip size="small" variant="outlined" label={`${history.crossDriveShowcase.drivesParticipated} Hiring Drive(s)`} />
                <Chip size="small" variant="outlined" label={`${history.crossDriveShowcase.roundsEvaluated} Evaluated Round(s)`} />
                <Chip size="small" color="primary" variant="outlined" label={`Average Score: ${history.crossDriveShowcase.averageScore}%`} />
                <Chip size="small" color="success" variant="outlined" label={`Peak Score: ${history.crossDriveShowcase.bestScore}%`} />
              </Stack>
              {history.globalReputation?.medals?.length > 0 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: history.crossDriveShowcase.highlights?.length ? 2 : 0 }}>
                  {history.globalReputation.medals.map((m) => (
                    <Chip key={m.code} size="small" color={m.tier || 'default'} variant="outlined" label={`Medal: ${m.title}`} />
                  ))}
                </Stack>
              )}
              {history.crossDriveShowcase.highlights?.length > 0 && (
                <Stack spacing={1}>
                  {history.crossDriveShowcase.highlights.map((h, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        px: 1.5,
                        py: 1,
                        borderRadius: 1.5,
                        border: '1px solid #e4e4e7',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Typography variant="body2">
                        <b>{h.driveTitle}</b> · {h.roundName} {h.roundType ? `(${h.roundType})` : ''}
                      </Typography>
                      <Chip
                        size="small"
                        label={`${h.score}%`}
                        color={h.score >= 70 ? 'success' : h.score >= 45 ? 'warning' : 'default'}
                      />
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        )}

        {skillChartData.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <BarChartCard
              title="Skill-Wise Interview Evaluation"
              subtitle="Weighted performance across evaluated interview questions (Good = 100%, Average = 50%, Poor = 0%)"
              data={skillChartData}
              formatValue={(v) => `${v}%`}
            />
          </Box>
        )}

        {(history?.experienceType === 'EXPERIENCED' || history?.experiences?.length > 0 || history?.currentCompany) && (
          <Card variant="outlined" sx={{ mb: 3 }}>
            <CardHeader
              title="Work Experience"
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              action={
                <Chip
                  label={
                    history.experienceYears != null
                      ? `${history.experienceYears} yr(s) experience`
                      : history.experienceType || 'EXPERIENCED'
                  }
                  color="primary"
                  size="small"
                  sx={{ mr: 1, mt: 0.5 }}
                />
              }
            />
            <Divider />
            <CardContent>
              {history.experiences?.length > 0 ? (
                <Stack spacing={1.5}>
                  {history.experiences.map((exp, idx) => (
                    <Box key={idx} sx={{ p: 1.5, borderRadius: 2, border: '1px solid #e4e4e7' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                        <Typography fontWeight={600} variant="body2">
                          {exp.jobRole || 'Role'}{exp.company ? ` @ ${exp.company}` : ''}
                        </Typography>
                        {exp.years != null && (
                          <Chip label={`${exp.years} yr(s)`} size="small" variant="outlined" />
                        )}
                      </Box>
                      {exp.description && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {exp.description}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2">
                  <b>{history.currentRole || 'Experienced'}</b>
                  {history.currentCompany ? ` @ ${history.currentCompany}` : ''}
                  {history.experienceYears != null ? ` · ${history.experienceYears} yr(s)` : ''}
                </Typography>
              )}
            </CardContent>
          </Card>
        )}

        {history?.crossDriveShowcase && (
          <Card variant="outlined" sx={{ mb: 3, borderColor: 'primary.light' }}>
            <CardHeader
              title="Verified Cross-Drive Track Record"
              subheader="Candidate opted in to share verified performance across previous hiring drives."
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
              action={
                <Chip
                  label={`Avg ${history.crossDriveShowcase.averageScore}% · Best ${history.crossDriveShowcase.bestScore}%`}
                  color="primary"
                  size="small"
                  sx={{ mr: 1, mt: 0.5 }}
                />
              }
            />
            <Divider />
            <CardContent>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: history.crossDriveShowcase.highlights?.length || history.globalReputation?.medals?.length ? 2 : 0 }}>
                {history.globalReputation?.globalRank && (
                  <Chip size="small" color="warning" label={`Global Rank #${history.globalReputation.globalRank}`} sx={{ fontWeight: 700 }} />
                )}
                {history.globalReputation?.totalPoints != null && (
                  <Chip size="small" color="primary" label={`${history.globalReputation.totalPoints} Global Pts`} sx={{ fontWeight: 700 }} />
                )}
                <Chip size="small" variant="outlined" label={`${history.crossDriveShowcase.drivesParticipated} Hiring Drive(s)`} />
                <Chip size="small" variant="outlined" label={`${history.crossDriveShowcase.roundsEvaluated} Evaluated Round(s)`} />
                <Chip size="small" color="primary" variant="outlined" label={`Average Score: ${history.crossDriveShowcase.averageScore}%`} />
                <Chip size="small" color="success" variant="outlined" label={`Peak Score: ${history.crossDriveShowcase.bestScore}%`} />
              </Stack>
              {history.globalReputation?.medals?.length > 0 && (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: history.crossDriveShowcase.highlights?.length ? 2 : 0 }}>
                  {history.globalReputation.medals.map((m) => (
                    <Chip key={m.code} size="small" color={m.tier || 'default'} variant="outlined" label={`Medal: ${m.title}`} />
                  ))}
                </Stack>
              )}
              {history.crossDriveShowcase.highlights?.length > 0 && (
                <Stack spacing={1}>
                  {history.crossDriveShowcase.highlights.map((h, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        px: 1.5,
                        py: 1,
                        borderRadius: 1.5,
                        border: '1px solid #e4e4e7',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Typography variant="body2">
                        <b>{h.driveTitle}</b> · {h.roundName} {h.roundType ? `(${h.roundType})` : ''}
                      </Typography>
                      <Chip
                        size="small"
                        label={`${h.score}%`}
                        color={h.score >= 70 ? 'success' : h.score >= 45 ? 'warning' : 'default'}
                      />
                    </Box>
                  ))}
                </Stack>
              )}
            </CardContent>
          </Card>
        )}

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

      {/* ── Tab 1: Round-by-Round Score & Failure History ── */}
      <TabPanel value={tab} index={1}>
        {history ? (
          <Card variant="outlined">
            <CardHeader
              title="Round-by-Round Score & Outcome History"
              subheader={`Status: ${history.status}${history.atsScore != null ? ` · ATS Score: ${history.atsScore}%` : ''}${history.eliminatedRoundName ? ` · Eliminated in: ${history.eliminatedRoundName}` : ''}`}
              titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
            />
            <Divider />
            <CardContent>
              {history.rounds?.length > 0 ? (
                <Stack spacing={1.5}>
                  {history.rounds.map((r) => (
                    <Box
                      key={r.roundId}
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        border: '1px solid #e4e4e7',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1,
                      }}
                    >
                      <Box>
                        <Typography fontWeight={600}>
                          {r.roundOrder}. {r.roundName} ({r.roundType} · {r.deliveryMode})
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Cutoff: {r.cutoffScore ?? 0}% · Score: {r.score != null ? `${r.score}%` : 'Not scored yet'}
                        </Typography>
                      </Box>
                      <Chip
                        label={r.outcome}
                        size="small"
                        color={
                          r.outcome === 'PASSED'
                            ? 'success'
                            : r.outcome === 'FAILED' || r.outcome === 'BELOW_CUTOFF'
                            ? 'error'
                            : 'default'
                        }
                      />
                    </Box>
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2" color="text.secondary">No rounds configured for this drive.</Typography>
              )}
            </CardContent>
          </Card>
        ) : (
          <Alert severity="info">Open this candidate from a hiring drive to view full round-by-round history.</Alert>
        )}
      </TabPanel>

      {/* ── Tab 2: AI Interview Transcripts & Session Questions ── */}
      <TabPanel value={tab} index={2}>
        {aiTranscripts.length > 0 ? (
          <Stack spacing={2.5}>
            {aiTranscripts.map((s) => (
              <Card variant="outlined" key={s.id}>
                <CardHeader
                  title={`AI Interview — ${s.roundName}`}
                  subheader={`Status: ${s.status}${s.overallScore != null ? ` · Overall Score: ${s.overallScore}%` : ''}`}
                  titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
                  action={
                    s.overallScore != null && (
                      <Chip
                        label={`${s.overallScore}%`}
                        color={s.overallScore >= 70 ? 'success' : s.overallScore >= 45 ? 'warning' : 'error'}
                        size="small"
                        sx={{ mr: 1, mt: 0.5, fontWeight: 700 }}
                      />
                    )
                  }
                />
                <Divider />
                <CardContent>
                  {s.aiSummary && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                      <b>AI Executive Summary:</b> {s.aiSummary}
                    </Alert>
                  )}
                  <Stack spacing={1.5}>
                    {(s.turns || []).map((t) => (
                      <Box key={t.id} sx={{ p: 1.5, borderRadius: 2, border: '1px solid #e4e4e7', bgcolor: '#fafafa' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75, flexWrap: 'wrap', gap: 1 }}>
                          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center' }}>
                            <Typography variant="caption" fontWeight={700}>Q{t.turnOrder}</Typography>
                            {t.skill && <Chip label={t.skill} size="small" variant="outlined" />}
                            {t.followup && <Chip label="Follow-up" size="small" color="info" />}
                          </Box>
                          {t.scoreOutOf10 != null && (
                            <Chip
                              label={`${t.scoreOutOf10}/10 (${t.verdict})`}
                              size="small"
                              color={t.verdict === 'GOOD' ? 'success' : t.verdict === 'AVERAGE' ? 'warning' : 'error'}
                            />
                          )}
                        </Box>
                        <Typography variant="body2" fontWeight={600} sx={{ mb: 0.75 }}>{t.questionText}</Typography>
                        <Typography variant="body2" sx={{ mb: 0.75, whiteSpace: 'pre-line' }}>
                          <b>Candidate:</b> {t.candidateAnswer || '(Not answered yet)'}
                        </Typography>
                        {t.understandingSummary && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                            <b>AI Evaluation:</b> {t.understandingSummary}
                          </Typography>
                        )}
                        {t.aiReply && (
                          <Typography variant="caption" color="primary" sx={{ display: 'block' }}>
                            <b>AI Reply:</b> {t.aiReply}
                          </Typography>
                        )}
                      </Box>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        ) : (
          <>
            <Alert severity="info" sx={{ mb: 2 }}>
              Questions are generated when the interviewer starts an interview session for this candidate, or automatically during an AI-conducted interview round.
            </Alert>
            <Typography variant="body2" color="text.secondary">
              No AI interview transcripts recorded for this candidate yet.
            </Typography>
          </>
        )}
      </TabPanel>

      {/* ── Tab 3: Offers, Documents & BGV ── */}
      <TabPanel value={tab} index={3}>
        <AdminOffersAndBgvTab
          hiringDriveId={hiringDriveId}
          candidateId={candidateId}
          candidateName={displayName}
        />
      </TabPanel>
      <ResumePreviewDialog
        open={resumeOpen}
        onClose={() => setResumeOpen(false)}
        resumeUrl={history?.resumeUrl}
        fileName={`${displayName}_Resume`}
      />
    </AdminLayout>
  );
}

export default AdminCandidateDetailPage;
