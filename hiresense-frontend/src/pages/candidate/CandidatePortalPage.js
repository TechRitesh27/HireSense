import React, { useEffect, useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Alert,
  Stack,
  Chip,
  Tabs,
  Tab,
  TextField,
  FormControlLabel,
  Switch,
} from '@mui/material';
import { Code, OpenInNew, WorkOutline, UploadFile, PersonOutline, Visibility, DeleteOutline, CheckCircleOutline, EmojiEvents, WorkspacePremium, AutoAwesome } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import CandidateOffersAndBgvSection from '../../components/candidate/CandidateOffersAndBgvSection';
import { ToastBridge } from '../../context/ToastContext';
import { PageHeader, StatusBadge, EmptyState, EducationExperienceSection, ResumePreviewDialog, PageLoader } from '../../components/ui';
import {
  getMyApplications,
  getOpenDrives,
  getMyCandidateProfile,
  updateMyCandidateProfile,
  deleteMyCandidateResume,
} from '../../api/candidatePortalApi';
import { getMyReputation } from '../../api/reputationApi';
import { uploadPublicResume } from '../../api/publicApi';
import { getCandidateWorkflowLabel } from '../../utils/interviewWorkflow';
import { REGEX } from '../../utils/validation';
import { tokens } from '../../theme/theme';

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
  const [tab, setTab] = useState('applications');
  const [applications, setApplications] = useState([]);
  const [openDrives, setOpenDrives] = useState([]);
  const [profile, setProfile] = useState(null);
  const [reputation, setReputation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [deletingResume, setDeletingResume] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [appRes, drivesRes, profRes, repRes] = await Promise.all([
          getMyApplications(),
          getOpenDrives(),
          getMyCandidateProfile(),
          getMyReputation().catch(() => ({ data: null })),
        ]);
        setApplications(appRes.data);
        setOpenDrives(drivesRes.data);
        setReputation(repRes.data);
        const p = profRes.data;
        if ((!p.educations || p.educations.length === 0) && (p.collegeName || p.degree)) {
          p.educations = [{ collegeName: p.collegeName, degree: p.degree, branch: p.branch, graduationYear: p.graduationYear || '' }];
        }
        if ((!p.experiences || p.experiences.length === 0) && (p.currentCompany || p.currentRole)) {
          p.experiences = [{ company: p.currentCompany, jobRole: p.currentRole, years: p.experienceYears || '', description: '' }];
        }
        setProfile(p);
      } catch {
        setError('Failed to load your candidate portal.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleProfileChange = (field) => (e) => {
    setProfile((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setError('');
    try {
      const res = await uploadPublicResume(file);
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(URL.createObjectURL(file));
      setProfile((prev) => ({
        ...prev,
        resumeUrl: res.data.resumeUrl,
        resumeFileName: res.data.fileName || file.name,
      }));
      setSuccess('Resume uploaded! Click "Save Reusable Profile" to store it for 1-click applications.');
    } catch (err) {
      setError(err.response?.data || 'Resume upload failed (PDF/DOCX up to 5MB).');
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  };

  const handleDeleteResume = async () => {
    setDeletingResume(true);
    setError('');
    setSuccess('');
    try {
      await deleteMyCandidateResume();
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl('');
      }
      setProfile((prev) => ({
        ...prev,
        resumeUrl: '',
        resumeFileName: '',
      }));
      setSuccess('Resume deleted from your profile.');
    } catch (err) {
      setError(err.response?.data || 'Failed to delete resume.');
    } finally {
      setDeletingResume(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!REGEX.NAME.test((profile.fullName || '').trim())) {
      setError('Enter a valid full name.');
      return;
    }
    if (profile.phone && !REGEX.PHONE.test(profile.phone.trim())) {
      setError('Enter a valid phone number (7-15 digits).');
      return;
    }
    setSavingProfile(true);
    try {
      const cleanEdus = (profile.educations || [])
        .filter((ed) => ed.collegeName?.trim() || ed.degree?.trim())
        .map((ed) => ({
          ...ed,
          graduationYear: ed.graduationYear ? Number(ed.graduationYear) : null,
        }));
      const cleanExps = (profile.experiences || [])
        .filter((ex) => ex.company?.trim() || ex.jobRole?.trim())
        .map((ex) => ({
          ...ex,
          years: ex.years ? Number(ex.years) : 0,
        }));

      const res = await updateMyCandidateProfile({
        ...profile,
        educations: cleanEdus,
        experiences: cleanExps,
        experienceYears: cleanExps.reduce((sum, x) => sum + (x.years || 0), 0),
        graduationYear: cleanEdus[0]?.graduationYear || null,
      });
      setProfile(res.data);
      setSuccess('Profile & reusable resume saved! All future applications will auto-fill.');
    } catch (err) {
      setError(err.response?.data || 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <CandidateLayout>
      <PageHeader
        title="Candidate Portal"
        subtitle="Track your applications, take assigned MCQ & coding tests, and manage your reusable profile & resume."
      />

      <ToastBridge
        error={error}
        success={success}
        onClearError={() => setError('')}
        onClearSuccess={() => setSuccess('')}
      />

      {reputation && (
        <Card variant="outlined" sx={{ mb: 2.5, bgcolor: '#fafafa' }}>
          <CardContent sx={{ py: 1.75, '&:last-child': { pb: 1.75 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <Chip
                  icon={<WorkspacePremium fontSize="small" />}
                  label={`${reputation.totalPoints ?? 0} Global Points`}
                  color="primary"
                  sx={{ fontWeight: 700 }}
                />
                {reputation.globalRank ? (
                  <Chip
                    icon={<EmojiEvents fontSize="small" />}
                    label={`Global Rank #${reputation.globalRank} of ${reputation.totalPublicCandidates}`}
                    color="warning"
                    variant="outlined"
                    sx={{ fontWeight: 600 }}
                  />
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    Enable &ldquo;Verified Cross-Drive Track Record&rdquo; in My Profile to appear on the Global Leaderboard
                  </Typography>
                )}
              </Box>
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                {(reputation.medals || []).map((m) => (
                  <Chip key={m.code} label={m.title} size="small" color={m.tier || 'default'} variant="outlined" />
                ))}
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        sx={{ mb: 3, borderBottom: `1px solid ${tokens.border}` }}
      >
        <Tab value="applications" label={`My Applications (${applications.length})`} />
        <Tab value="profile" icon={<PersonOutline fontSize="small" />} iconPosition="start" label="My Profile & Resume" />
        <Tab value="drives" label={`Open Drives (${openDrives.length})`} />
        <Tab value="offers" label="Offers & BGV" />
      </Tabs>

      {loading ? (
        <PageLoader variant="cards" message="Loading your portal..." />
      ) : tab === 'applications' ? (
        applications.length === 0 ? (
          <EmptyState
            icon={<WorkOutline />}
            title="No applications yet"
            description="Complete your profile once, then apply to any open hiring drive with 1 click."
            action={
              <Button variant="contained" onClick={() => setTab('drives')}>
                Browse Open Drives
              </Button>
            }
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
                        label={getCandidateWorkflowLabel(app.status, 'CANDIDATE')}
                        variant={STATUS_BADGE_VARIANT[app.status] || 'neutral'}
                      />
                    </Box>

                    {app.decisionNotes && (
                      <Alert severity={app.status === 'SELECTED' ? 'success' : 'info'} sx={{ my: 1.5 }}>
                        {app.decisionNotes}
                      </Alert>
                    )}

                    {app.rounds?.length > 0 && (
                      <Box sx={{ mt: 2 }}>
                        <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                          HIRING ROUNDS &amp; CONDUCTION
                        </Typography>
                        <Stack spacing={1}>
                          {app.rounds.map((r) => {
                            const linkedAssessment = (app.assessments || []).find((a) => a.roundId === r.roundId);
                            const isAssessmentRound = r.roundType === 'ASSESSMENT' || r.roundType === 'CODING';
                            return (
                            <Box
                              key={r.roundId}
                              sx={{
                                p: 1.25,
                                borderRadius: 2,
                                border: '1px solid #e4e4e7',
                                bgcolor: tokens.bg,
                              }}
                            >
                              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                                  <Typography variant="body2" fontWeight={600}>
                                    {r.roundOrder}. {r.name}
                                  </Typography>
                                  <Chip label={r.roundType} size="small" variant="outlined" />
                                  <Chip
                                    label={r.deliveryMode || 'ONLINE'}
                                    size="small"
                                    color={r.deliveryMode === 'OFFLINE' ? 'warning' : 'info'}
                                    variant="outlined"
                                  />
                                  {r.isGroupRound && <Chip label="Group" size="small" color="secondary" variant="outlined" />}
                                </Stack>
                                <Stack direction="row" spacing={1} alignItems="center">
                                  {(r.aiConducted || r.roundType === 'AI_INTERVIEW') ? (
                                    r.aiInterviewStatus === 'COMPLETED' ? (
                                      <StatusBadge label="AI Interview Completed" variant="success" />
                                    ) : (
                                      <Button
                                        size="small"
                                        variant="contained"
                                        startIcon={<AutoAwesome fontSize="small" />}
                                        onClick={() => navigate(`/candidate/ai-interview/${r.roundId}`)}
                                      >
                                        {r.aiInterviewStatus === 'IN_PROGRESS' ? 'Resume AI Interview' : 'Start AI Interview'}
                                      </Button>
                                    )
                                  ) : linkedAssessment ? (
                                    linkedAssessment.submitted ? (
                                      <StatusBadge label="Submitted" variant="success" />
                                    ) : linkedAssessment.windowStatus === 'UPCOMING' ? (
                                      <Chip
                                        label={`Opens ${String(linkedAssessment.scheduledAt).replace('T', ' ').slice(0, 16)}`}
                                        size="small"
                                        color="info"
                                        variant="outlined"
                                      />
                                    ) : linkedAssessment.windowStatus === 'CLOSED' ? (
                                      <Chip label="Time Slot Closed" size="small" color="default" variant="outlined" />
                                    ) : (
                                      <Button
                                        size="small"
                                        variant="contained"
                                        startIcon={<Code fontSize="small" />}
                                        onClick={() => navigate(`/candidate/assessments/${linkedAssessment.roundId}`)}
                                      >
                                        Start Test
                                      </Button>
                                    )
                                  ) : isAssessmentRound ? (
                                    <Chip label="Upcoming" size="small" color="default" variant="outlined" />
                                  ) : null}
                                  {r.deliveryMode !== 'OFFLINE' && r.meetingLink && (
                                    <Button
                                      size="small"
                                      variant="contained"
                                      component="a"
                                      href={r.meetingLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      endIcon={<OpenInNew fontSize="small" />}
                                    >
                                      {r.isGroupRound ? 'Join Group Call' : 'Join Call'}
                                    </Button>
                                  )}
                                </Stack>
                              </Box>
                              {(r.scheduledAt || linkedAssessment?.durationMinutes) && (
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                  {r.scheduledAt ? `Scheduled: ${String(r.scheduledAt).replace('T', ' ').slice(0, 16)}` : ''}
                                  {r.scheduledAt && linkedAssessment?.durationMinutes ? ' · ' : ''}
                                  {linkedAssessment?.durationMinutes ? `Duration: ${linkedAssessment.durationMinutes} min` : ''}
                                </Typography>
                              )}
                              {r.deliveryMode === 'OFFLINE' && r.venueAddress && (
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                  Venue: <b>{r.venueAddress}</b>
                                </Typography>
                              )}
                              {r.instructions && (
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                  {r.instructions}
                                </Typography>
                              )}
                            </Box>
                            );
                          })}
                        </Stack>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )
      ) : tab === 'profile' && profile ? (
        <Card sx={{ maxWidth: 820, borderRadius: 3 }}>
          <Box
            sx={{
              px: 3,
              py: 2.5,
              borderBottom: `1px solid ${tokens.border}`,
              background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1.5,
            }}
          >
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Reusable Candidate Profile
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Save your details and resume once—every new hiring drive you apply to auto-fills in 1 click.
              </Typography>
            </Box>
            {profile.experienceType && (
              <Chip
                size="small"
                color="primary"
                variant="outlined"
                label={profile.experienceType === 'EXPERIENCED' ? 'Experienced Professional' : 'Fresher / Student'}
              />
            )}
          </Box>
          <CardContent sx={{ p: { xs: 2, sm: 3 } }}>

            <Box component="form" onSubmit={handleSaveProfile}>
              <Stack spacing={2}>
                <TextField label="Full Name" fullWidth value={profile.fullName || ''} onChange={handleProfileChange('fullName')} />
                <TextField label="Email" fullWidth disabled value={profile.email || ''} />
                <TextField label="Phone Number" fullWidth value={profile.phone || ''} onChange={handleProfileChange('phone')} />

                <Tabs
                  value={profile.experienceType || 'FRESHER'}
                  onChange={(_, v) => setProfile((p) => ({ ...p, experienceType: v }))}
                  sx={{ borderBottom: `1px solid ${tokens.border}` }}
                >
                  <Tab value="FRESHER" label="Fresher / Student" />
                  <Tab value="EXPERIENCED" label="Experienced Professional" />
                </Tabs>

                <EducationExperienceSection
                  experienceType={profile.experienceType || 'FRESHER'}
                  educations={profile.educations || []}
                  onChangeEducations={(educations) => setProfile((p) => ({ ...p, educations }))}
                  experiences={profile.experiences || []}
                  onChangeExperiences={(experiences) => setProfile((p) => ({ ...p, experiences }))}
                />

                <Box sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: tokens.bg }}>
                  <Typography variant="body2" fontWeight={600} sx={{ mb: 1 }}>
                    Saved Default Resume (PDF or DOCX)
                  </Typography>
                  {profile.resumeUrl && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                      Current: <b>{profile.resumeFileName || profile.resumeUrl}</b>
                    </Typography>
                  )}
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button component="label" variant="outlined" startIcon={<UploadFile />} disabled={uploadingResume || deletingResume}>
                      {uploadingResume ? 'Uploading...' : profile.resumeUrl ? 'Replace Resume' : 'Upload Resume'}
                      <input
                        type="file"
                        hidden
                        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleResumeUpload}
                      />
                    </Button>
                    {profile.resumeUrl && (
                      <>
                        <Button
                          variant="outlined"
                          startIcon={<Visibility />}
                          onClick={() => setPreviewOpen(true)}
                          disabled={uploadingResume || deletingResume}
                        >
                          Preview
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          startIcon={<DeleteOutline />}
                          onClick={handleDeleteResume}
                          disabled={uploadingResume || deletingResume}
                        >
                          {deletingResume ? 'Deleting...' : 'Delete'}
                        </Button>
                      </>
                    )}
                  </Stack>
                </Box>

                <Box sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: '#fafafa' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>
                        Verified Cross-Drive Track Record
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Optionally showcase your past hiring drive participation and assessment/interview scores to recruiters.
                      </Typography>
                    </Box>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={Boolean(profile.shareTrackRecord)}
                          onChange={(e) => setProfile({ ...profile, shareTrackRecord: e.target.checked })}
                        />
                      }
                      label={
                        <Typography variant="caption" fontWeight={600}>
                          {profile.shareTrackRecord ? 'Public to Recruiters' : 'Private'}
                        </Typography>
                      }
                    />
                  </Box>
                  {profile.trackRecordPreview && (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
                      <Chip size="small" variant="outlined" label={`${profile.trackRecordPreview.drivesParticipated} Drive(s)`} />
                      <Chip size="small" variant="outlined" label={`${profile.trackRecordPreview.roundsEvaluated} Round(s) Scored`} />
                      <Chip size="small" color="primary" variant="outlined" label={`Avg Score: ${profile.trackRecordPreview.averageScore}%`} />
                      <Chip size="small" color="success" variant="outlined" label={`Best Score: ${profile.trackRecordPreview.bestScore}%`} />
                    </Box>
                  )}
                </Box>

                <Button type="submit" variant="contained" size="large" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save Reusable Profile'}
                </Button>
              </Stack>
            </Box>
          </CardContent>
        </Card>
      ) : tab === 'drives' ? (
        <Grid container spacing={2}>
          {openDrives.map((d) => {
            const isApplied = Boolean(d.alreadyApplied) || applications.some((a) => a.hiringDriveId === d.hiringDriveId);
            return (
            <Grid item xs={12} sm={6} md={4} key={d.hiringDriveId}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1, p: 2.5 }}>
                  <Typography variant="caption" color="text.secondary">{d.companyName}</Typography>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>{d.postTitle || d.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {d.postSummary || d.description || d.jobDescription || 'Active technical hiring drive'}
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
                  {isApplied ? (
                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      color="success"
                      disabled
                      startIcon={<CheckCircleOutline fontSize="small" />}
                    >
                      Already Applied
                    </Button>
                  ) : (
                    <Button
                      fullWidth
                      size="small"
                      variant="contained"
                      endIcon={<OpenInNew fontSize="small" />}
                      onClick={() => navigate(`/apply/${d.publicSlug}`)}
                    >
                      1-Click Apply
                    </Button>
                  )}
                </CardActions>
              </Card>
            </Grid>
            );
          })}
        </Grid>
      ) : (
        <CandidateOffersAndBgvSection />
      )}

      <ResumePreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        resumeUrl={profile?.resumeUrl}
        fileName={profile?.resumeFileName}
        localBlobUrl={localPreviewUrl}
      />
    </CandidateLayout>
  );
}

export default CandidatePortalPage;
