import VerificationPanel from '../../components/VerificationPanel';
import VerifiedBadge from '../../components/ui/VerifiedBadge';
import { ProfileOverview, CareerEditor } from '../../components/candidate/CareerEditor';
import { careerError, distinctSkills } from '../../utils/career';
import Achievements from '../../components/ui/Achievements';
import React, { useEffect, useState } from 'react';
import {
  Box, Card, CardContent, CardActions, Typography, Button, Alert, Stack,
  Chip, Tabs, Tab, TextField, FormControlLabel, Switch, MenuItem,
} from '@mui/material';
import { WorkspacePremium, EmojiEvents, UploadFile, Visibility, DeleteOutline, Refresh, Search } from '@mui/icons-material';
import { Link, useSearchParams } from 'react-router-dom';
import CandidateLayout from '../../components/CandidateLayout';
import CandidateOffersAndBgvSection from '../../components/candidate/CandidateOffersAndBgvSection';
import { ToastBridge } from '../../context/ToastContext';
import { DataPagination, ConfirmActionDialog, EducationExperienceSection, ResumePreviewDialog, PageLoader } from '../../components/ui';
import { getMyCandidateProfile, updateMyCandidateProfile, deleteMyCandidateResume } from '../../api/candidatePortalApi';
import { getMyReputation } from '../../api/reputationApi';
import { uploadPublicResume } from '../../api/publicApi';
import { REGEX } from '../../utils/validation';
import { tokens } from '../../theme/theme';
import useDirectory from '../../utils/useDirectory';
import { friendlyError } from '../../utils/friendlyError';
import ApplicationCard from './ApplicationCard';
import { stripHtmlToText } from '../../utils/richText';

const sections = {
  applications: 'Applications',
  jobs: 'Find jobs',
  offers: 'Offers & documents',
  profile: 'Profile',
};

function CandidatePortalPage() {
  const [params, setParams] = useSearchParams();
  const tab = Object.keys(sections).includes(params.get('tab')) ? params.get('tab') : 'applications';
  const [visitedProfile, setVisitedProfile] = useState(false);
  useEffect(() => {
    if (tab === 'profile') setVisitedProfile(true);
  }, [tab]);
  return (
    <CandidateLayout>
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} mb={2.5}>
        <Typography component="h1" variant="h5" fontWeight={700} mr="auto">{sections[tab]}</Typography>
        {tab === 'applications' && <Button component={Link} to="?tab=jobs" startIcon={<Search />} variant="contained">Find jobs</Button>}
      </Stack>
      <Tabs value={tab} aria-label="Candidate navigation" onChange={(_, value) => setParams({ tab: value })}
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider',
          '& .MuiTabs-flexContainer': { display: { xs: 'grid', sm: 'flex' }, gridTemplateColumns: '1fr 1fr' },
          '& .MuiTab-root': { minWidth: 0, px: { xs: 0.25, sm: 2 } },
          '& .MuiTab-root.Mui-selected': { color: 'primary.dark', bgcolor: '#e8efff' },
          '& .MuiTabs-indicator': { display: { xs: 'none', sm: 'block' } },
        }}>
        {Object.entries(sections).map(([value,label]) => <Tab key={value} value={value} label={label} />)}
      </Tabs>
      {tab === 'offers' && <CandidateOffersAndBgvSection />}
      {(tab === 'profile' || visitedProfile) && <Box hidden={tab !== 'profile'}><Profile /></Box>}
      {(tab === 'applications' || tab === 'jobs') && <Directory key={tab} jobs={tab === 'jobs'} />}
    </CandidateLayout>
  );
}

function Directory({ jobs }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [now, setNow] = useState(Date.now);
  const { items, total, error, loading, reload, pagination } = useDirectory(
    jobs ? '/candidate-portal/jobs' : '/candidate-portal/applications/page',
    { q: search.trim(), filter: filter || undefined }, jobs ? 12 : 10
  );
  useEffect(() => {
    if (jobs) return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [jobs]);

  return (
    <Stack spacing={2}>
      <Stack direction="row" flexWrap="wrap" gap={1.5} alignItems="center">
        <TextField type="search" size="small" value={search} onChange={e => setSearch(e.target.value)}
          label={jobs ? 'Job, skill, company or location' : 'Search by job or company'}
          sx={{ flex: '1 1 250px', maxWidth: 510 }} inputProps={{ maxLength: 120 }} />
        {!jobs && <TextField select size="small" label="Show" sx={{ minWidth: 165 }}
          value={filter || 'all'} onChange={e => setFilter(e.target.value === 'all' ? '' : e.target.value)}>
          <MenuItem value="all">All applications</MenuItem>
          <MenuItem value="active">In progress</MenuItem>
          <MenuItem value="finished">Decided</MenuItem>
        </TextField>}
        <Button startIcon={<Refresh />} onClick={reload} disabled={loading}>Refresh</Button>
        {!loading && !error && <Typography variant="body2" role="status" sx={{ ml: 'auto' }}>{total} {jobs ? (total === 1 ? 'job' : 'jobs') : (total === 1 ? 'application' : 'applications')}</Typography>}
      </Stack>
      {loading ? <PageLoader variant="cards" message={jobs ? 'Finding jobs...' : 'Loading applications...'} /> :
        error ? <Alert severity="error" action={<Button onClick={reload}>Try again</Button>}>{error}</Alert> :
        items.length === 0 ? (
          <Card sx={{ textAlign: 'center', p: 5 }}>
            <Typography variant="h6" mb={1}>{search || filter ? 'No matches' : jobs ? 'No open jobs right now' : 'No applications yet'}</Typography>
            {search || filter ? <Button onClick={() => { setSearch(''); setFilter(''); }}>Clear filters</Button> :
              jobs ? <Typography>Check back later for new opportunities.</Typography> :
                <Typography>Start with <Link to="?tab=jobs">Find jobs</Link> or <Link to="?tab=profile">add your resume</Link> to speed up your next application.</Typography>}
          </Card>
        ) : jobs ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
            {items.map(job => (
              <Card key={job.hiringDriveId} sx={{ display: 'flex', flexDirection: 'column', overflowWrap: 'anywhere', minWidth: 0 }}>
                <CardContent sx={{ flex: 1 }}>
                  <Typography variant="body2">{job.companyName} <VerifiedBadge badge={job.companyBadge} /></Typography>
                  <Typography variant="h6" component="h2">{job.postTitle || job.title}</Typography>
                  <Typography variant="body2" mb={1}>{[job.location, job.employmentType, job.experienceRange, job.salaryRange].filter(Boolean).join(' / ')}</Typography>
                  <Typography variant="body2" sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{stripHtmlToText(job.postSummary)}</Typography>
                  <Stack direction="row" gap={0.5} flexWrap="wrap" mt={1.5}>
                    {job.requiredSkills?.split(',').slice(0,5).map((s,i) => <Chip key={i} label={s.trim()} />)}
                  </Stack>
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  <Typography variant="body2">{job.endDate && 'Apply by ' + new Date(job.endDate + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</Typography>
                  {job.alreadyApplied ? <Button component={Link} to="?tab=applications">View applications</Button> :
                    <Button variant="contained" component={Link} to={'/apply/' + job.publicSlug}>View job &amp; apply</Button>}
                </CardActions>
              </Card>
            ))}
          </Box>
        ) : <Stack gap={2}>{items.map(app => <ApplicationCard key={app.candidateId} app={app} now={now} />)}</Stack>}
      <DataPagination {...pagination} />
    </Stack>
  );
}

function Profile() {
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reputation, setReputation] = useState(null);
  const [pointsLoading, setPointsLoading] = useState(false);
  const loadPoints = async () => {
    setPointsLoading(true);
    try {
      setReputation((await getMyReputation()).data);
    } catch (err) {
      setError(friendlyError(err, 'We could not load your points. Try again later.'));
    } finally {
      setPointsLoading(false);
    }
  };
  const [profile, setProfile] = useState(null);
  const [profileRevision, setProfileRevision] = useState(0);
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
    let active = true;
    setLoading(true);
    setError('');
    getMyCandidateProfile()
      .then(({ data: p }) => {
        if (!active) return;
        if ((!p.educations || p.educations.length === 0) && (p.collegeName || p.degree)) {
          p.educations = [{ collegeName: p.collegeName, degree: p.degree, branch: p.branch, graduationYear: p.graduationYear || '' }];
        }
        if ((!p.experiences || p.experiences.length === 0) && (p.currentCompany || p.currentRole)) {
          p.experiences = [{ company: p.currentCompany, jobRole: p.currentRole, years: p.experienceYears || '', description: '' }];
        }
        setProfile(p);
      })
      .catch(err => { if (active) setError(friendlyError(err, 'We could not load your profile.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  const handleProfileChange = (field) => (e) => {
    setProfile((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      setError('Choose a PDF or DOCX file up to 5 MB.');
      e.target.value = '';
      return;
    }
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
      setSuccess('Resume uploaded. Save your profile to use it for future applications.');
    } catch (err) {
      setError(friendlyError(err, 'We could not upload your resume. Please try again.'));
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  };

  const handleDeleteResume = async () => {
    setConfirmDelete(false);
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
      setError(friendlyError(err, 'Your resume could not be removed. Please try again.'));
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
    const invalid = careerError(profile.career);
    if (invalid) {
      setError(invalid);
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
        career: profile.career ? { ...profile.career, skills: distinctSkills(profile.career.skills) } : null,
        educations: cleanEdus,
        experiences: cleanExps,
        experienceYears: cleanExps.reduce((sum, x) => sum + (x.years || 0), 0),
        graduationYear: cleanEdus[0]?.graduationYear || null,
      });
      setProfile(res.data);
      setProfileRevision(value => value + 1);
      setReputation(null);
      setSuccess('Your profile is saved.');
    } catch (err) {
      setError(friendlyError(err, 'Your changes could not be saved. Please try again.'));
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) return <PageLoader variant="detail" message="Loading your profile..." />;
  if (!profile) return <Alert severity="error" action={<Button onClick={() => setAttempt(n => n + 1)}>Try again</Button>}>{error}</Alert>;

  return (
    <Stack spacing={2} maxWidth={820}>
      <ToastBridge error={error} success={success} onClearError={() => setError('')} onClearSuccess={() => setSuccess('')} />
        <Card sx={{ maxWidth: 820, borderRadius: 3 }}>
          <ProfileOverview profile={profile} />
          <CardContent sx={{ p: { xs: 2, sm: 3 } }}>

            <Box component="form" onSubmit={handleSaveProfile}>
              <Stack spacing={2}>
                <Typography variant="subtitle1" fontWeight={700}>Contact details</Typography>
                <TextField helperText={profile.identityBadge ? "Saving a different name will remove your identity badge and require a new check." : undefined} id="profile-contact" label="Full Name" fullWidth value={profile.fullName || ''} onChange={handleProfileChange('fullName')} />
                <TextField label="Email" fullWidth disabled value={profile.email || ''} />
                <TextField label="Phone Number" fullWidth value={profile.phone || ''} onChange={handleProfileChange('phone')} />

                <Box id="profile-resume" tabIndex={-1} sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: tokens.bg }}>
                  <Typography variant="body2" fontWeight={600} sx={{ mb: 1 }}>
                    Resume (PDF or DOCX, up to 5 MB)
                  </Typography>
                  {profile.resumeUrl && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                      Current: <b>{profile.resumeFileName || 'Saved resume'}</b>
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
                          onClick={() => setConfirmDelete(true)}
                          disabled={uploadingResume || deletingResume}
                        >
                          {deletingResume ? 'Deleting...' : 'Delete'}
                        </Button>
                      </>
                    )}
                  </Stack>
                </Box>

                <CareerEditor career={profile.career || {}} onChange={patch =>
                  setProfile(p=>({...p,career:{...p.career,...patch}}))} />

                <Typography id="profile-background" tabIndex={-1} variant="subtitle1" fontWeight={700}>Education and experience</Typography>
                <Tabs
                  variant="fullWidth"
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

                <Box sx={{ p: 2, borderRadius: 2, border: `1px solid ${tokens.border}`, bgcolor: '#fafafa' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                    <Box>
                      <Typography variant="subtitle2" fontWeight={700}>
                        Share your past results
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Let recruiters see your past applications and interview scores. You can turn this off at any time.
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
                      <Chip size="small" variant="outlined" label={`${profile.trackRecordPreview.drivesParticipated} applications`} />
                      <Chip size="small" variant="outlined" label={`${profile.trackRecordPreview.roundsEvaluated} rounds scored`} />
                      <Chip size="small" color="primary" variant="outlined" label={`Avg Score: ${profile.trackRecordPreview.averageScore}%`} />
                      <Chip size="small" color="success" variant="outlined" label={`Best Score: ${profile.trackRecordPreview.bestScore}%`} />
                    </Box>
                  )}
                </Box>

                <Button type="submit" variant="contained" size="large" disabled={savingProfile || uploadingResume || deletingResume}>
                  {savingProfile ? 'Saving...' : 'Save profile'}
                </Button>
              </Stack>
            </Box>
          </CardContent>
        </Card>
      <VerificationPanel revision={profileRevision} />
      {!reputation && <Button disabled={pointsLoading} onClick={loadPoints}>
        {pointsLoading ? 'Loading...' : 'View achievements and points'}
      </Button>}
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
                    Turn on sharing above if you want recruiters to see your results.
                  </Typography>
                )}
              </Box>
            </Box>
            <Achievements reputation={reputation} />
          </CardContent>
        </Card>
      )}

      <ConfirmActionDialog open={confirmDelete} title="Remove your resume?"
        message="This removes your saved resume from your profile. You can upload another one later."
        confirmLabel="Remove resume" confirmColor="error" onConfirm={handleDeleteResume} onClose={() => setConfirmDelete(false)} />
      <ResumePreviewDialog
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        resumeUrl={profile?.resumeUrl}
        fileName={profile?.resumeFileName}
        localBlobUrl={localPreviewUrl}
      />
    </Stack>
  );
}

export default CandidatePortalPage;
