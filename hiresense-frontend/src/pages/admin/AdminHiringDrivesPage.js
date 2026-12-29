import { friendlyError } from '../../utils/friendlyError';
import useDirectory from '../../utils/useDirectory';
import React, { useState } from 'react';
import {
  Alert, Box, Typography, Button, Card, CardContent, CardActions,
  Chip, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Grid, CircularProgress, Stack,
  IconButton, FormControlLabel, Checkbox, Divider, Paper, Collapse, Autocomplete,
} from '@mui/material';
import { Add, WorkOutline, ArrowForward, Campaign, DeleteOutline, HelpOutline, AutoAwesome } from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { ToastBridge } from '../../context/ToastContext';
import { DataPagination, PageLoader } from '../../components/ui';
import { createHiringDrive, updateHiringDriveStatus, updateAcceptingApplications, updateHiringDrivePost, suggestRequiredSkills } from '../../api/hiringDriveApi';

const STATUS_COLORS = {
  DRAFT: 'default',
  ACTIVE: 'success',
  COMPLETED: 'info',
  CANCELLED: 'error',
};

const STATUS_OPTIONS = ['DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

function AdminHiringDrivesPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { items: drives, loading, reload: fetchDrives, error: loadError, pagination } =
    useDirectory('/hiring-drives/page', { q: query.trim(), status: status || undefined }, 12);
  const filtering = Boolean(query || status);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [publishOnCreate, setPublishOnCreate] = useState(false);
  const [createCustomFields, setCreateCustomFields] = useState([]);

  // Edit / Publish Hiring Post later dialog
  const [postDrive, setPostDrive] = useState(null);
  const [guideOpen, setGuideOpen] = useState(() => localStorage.getItem('hf_hide_admin_guide') === '0');
  const [postForm, setPostForm] = useState({
    publishedToBoard: true,
    title: '',
    jobDescription: '',
    requiredSkills: '',
    postTitle: '',
    location: '',
    employmentType: 'Full-Time',
    experienceRange: '',
    salaryRange: '',
    keyResponsibilities: '',
    qualifications: '',
    otherDetails: '',
    postSummary: '',
    customFields: [],
  });
  const [savingPost, setSavingPost] = useState(false);
  const [success, setSuccess] = useState('');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [skillSuggestions, setSkillSuggestions] = useState([]);
  const [suggestingSkills, setSuggestingSkills] = useState(false);

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm();

  const handleCreate = async (data) => {
    setSubmitting(true);
    try {
      const cleanedFields = createCustomFields
        .filter((f) => f.label && f.label.trim())
        .map((f, idx) => ({
          key: f.key || `custom_${idx + 1}`,
          label: f.label.trim(),
          type: f.type || 'TEXT',
          required: Boolean(f.required),
        }));
      await createHiringDrive({
        ...data,
        requiredSkills: selectedSkills.length > 0 ? selectedSkills.join(', ') : (data.requiredSkills || ''),
        description: data.jobDescription || '',
        publishedToBoard: publishOnCreate,
        customFields: cleanedFields,
      });
      reset();
      setSelectedSkills([]);
      setSkillSuggestions([]);
      setPublishOnCreate(false);
      setCreateCustomFields([]);
      setQuery('');
      setStatus('');
      setCreateOpen(false);
      setSuccess('Hiring drive created (1 credit deducted).');
      fetchDrives();
    } catch (err) {
      setError(friendlyError(err, 'Failed to create hiring drive.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openPostDialog = (drive) => {
    setPostDrive(drive);
    setPostForm({
      publishedToBoard: drive.publishedToBoard || true,
      title: drive.title || '',
      jobDescription: drive.jobDescription || '',
      requiredSkills: drive.requiredSkills || '',
      postTitle: drive.postTitle || drive.title || '',
      location: drive.location || '',
      employmentType: drive.employmentType || 'Full-Time',
      experienceRange: drive.experienceRange || '',
      salaryRange: drive.salaryRange || '',
      keyResponsibilities: drive.keyResponsibilities || '',
      qualifications: drive.qualifications || '',
      otherDetails: drive.otherDetails || '',
      postSummary: drive.postSummary || drive.description || '',
      customFields: drive.customFields || [],
    });
  };

  const handleSavePost = async () => {
    if (!postDrive) return;
    if (!postForm.title.trim()) {
      setError('Drive title is required.');
      return;
    }
    setSavingPost(true);
    try {
      const cleanedFields = (postForm.customFields || [])
        .filter((f) => f.label && f.label.trim())
        .map((f, idx) => ({
          key: f.key || `custom_${idx + 1}`,
          label: f.label.trim(),
          type: f.type || 'TEXT',
          required: Boolean(f.required),
        }));
      await updateHiringDrivePost(postDrive.id, { ...postForm, customFields: cleanedFields });
      setSuccess(
        postForm.publishedToBoard
          ? `Published hiring post for "${postDrive.title}" to the public careers board.`
          : `Unpublished hiring post for "${postDrive.title}".`
      );
      setPostDrive(null);
      fetchDrives();
    } catch (err) {
      setError(friendlyError(err, 'Failed to update hiring post.'));
    } finally {
      setSavingPost(false);
    }
  };

  const handleStatusChange = async (driveId, newStatus) => {
    try {
      await updateHiringDriveStatus(driveId, newStatus);
      fetchDrives();
    } catch (err) {
      setError(friendlyError(err, 'Failed to update status.'));
    }
  };

  return (
    <AdminLayout>
      <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Typography component="h1" variant="h5" fontWeight={700}>Hiring drives</Typography>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Button
            size="small"
            variant="outlined"
            startIcon={<HelpOutline fontSize="small" />}
            onClick={() => {
              const next = !guideOpen;
              setGuideOpen(next);
              localStorage.setItem('hf_hide_admin_guide', next ? '0' : '1');
            }}
          >
            {guideOpen ? 'Hide Guide' : 'How It Works'}
          </Button>
          {(drives.length > 0 || filtering) && (
            <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              New drive
            </Button>
          )}
        </Stack>
      </Box>

      <Collapse in={guideOpen}>
        <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'grey.50' }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
            How hiring works
          </Typography>
          <Grid container spacing={2}>
            {[
              { step: '1. Create a Drive', desc: 'Set up the job role, required skills, and optionally publish it on your public careers board.' },
              { step: '2. Add Candidates', desc: 'Open the drive to upload Excel/sheets, add candidates manually, or receive online applications.' },
              { step: '3. Run Rounds', desc: 'Add Test (MCQ/Coding) or Interview rounds, auto-generate questions, assign interviewers, and send invites.' },
              { step: '4. Shortlist & Decide', desc: 'Review scores in Rankings & Decisions to advance top candidates or mark Selected / Rejected.' },
            ].map((item) => (
              <Grid item xs={12} sm={6} md={3} key={item.step}>
                <Box sx={{ p: 1.5, height: '100%', bgcolor: 'background.paper', borderRadius: 1.5, border: '1px solid #e4e4e7' }}>
                  <Typography variant="body2" fontWeight={700} color="primary" gutterBottom>
                    {item.step}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.45 }}>
                    {item.desc}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Paper>
      </Collapse>

      <ToastBridge
        error={error}
        success={success}
        onClearError={() => setError('')}
        onClearSuccess={() => setSuccess('')}
      />

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} mb={3}>
          <TextField
            size="small" fullWidth label="Search by title, skill or location"
            type="search" inputProps={{ maxLength: 120 }} value={query} onChange={e => setQuery(e.target.value)}
          />
          <TextField
            select size="small" label="Status" value={status || 'all'}
            onChange={e => setStatus(e.target.value === 'all' ? '' : e.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="all">All statuses</MenuItem>
            {STATUS_OPTIONS.map(option => (
              <MenuItem key={option} value={option}>{option[0] + option.slice(1).toLowerCase()}</MenuItem>
            ))}
          </TextField>
      </Stack>

      {loadError ? (
        <Alert severity="error" action={<Button onClick={fetchDrives}>Try again</Button>}>{loadError}</Alert>
      ) : loading ? (
        <PageLoader variant="cards" message="Loading hiring drives..." />
      ) : !filtering && drives.length === 0 ? (
        <Paper variant="outlined" sx={{ textAlign: 'center', px: 3, py: 6 }}>
          <WorkOutline color="primary" fontSize="large" />
          <Typography variant="h6" component="h2" my={1}>Create your first hiring drive</Typography>
          <Typography color="text.secondary" variant="body2" mb={3}>
            A drive keeps applications, interviews and decisions for one role together.
          </Typography>
          <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>Create drive</Button>
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {!drives.length && (
            <Grid item xs={12} textAlign="center" role="status">
              <Typography>No drives match your filters.</Typography>
              <Button onClick={() => { setQuery(''); setStatus(''); }}>Clear filters</Button>
            </Grid>
          )}
          {drives.map((drive) => {
            const skills = (drive.requiredSkills || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            const summaryText = drive.jobDescription || drive.description || 'No description provided.';
            return (
            <Grid item xs={12} sm={6} md={6} xl={4} key={drive.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Typography variant="h6" fontWeight={600} sx={{ fontSize: '1rem', lineHeight: 1.3 }}>
                      {drive.title}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                      {drive.publishedToBoard && (
                        <Chip label="Public Post" color="primary" size="small" variant="outlined" />
                      )}
                      {drive.status === 'ACTIVE' && (
                        <Chip
                          label={drive.acceptingApplications !== false ? 'Applications open' : 'Applications closed'}
                          color={drive.acceptingApplications !== false ? 'success' : 'warning'}
                          size="small"
                          variant="outlined"
                        />
                      )}
                      <Chip
                        label={drive.status}
                        color={STATUS_COLORS[drive.status]}
                        size="small"
                      />
                    </Box>
                  </Box>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      minHeight: 40,
                    }}
                  >
                    {summaryText}
                  </Typography>

                  {skills.length > 0 && (
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {skills.slice(0, 4).map((skill) => (
                        <Chip key={skill} label={skill} size="small" variant="outlined" sx={{ fontSize: '0.7rem', height: 22 }} />
                      ))}
                      {skills.length > 4 && (
                        <Chip label={`+${skills.length - 4} more`} size="small" sx={{ fontSize: '0.7rem', height: 22 }} />
                      )}
                    </Stack>
                  )}

                  {(drive.location || drive.experienceRange || drive.salaryRange) && (
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {[drive.location, drive.experienceRange, drive.salaryRange].filter(Boolean).join(' · ')}
                    </Typography>
                  )}

                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                    Open: {drive.startDate} · Close: {drive.endDate}
                  </Typography>

                  {/* Status change */}
                  <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mt: 'auto', pt: 0.5 }}>
                    <TextField
                      select
                      size="small"
                      label="Drive Status"
                      value={drive.status}
                      onChange={(e) => handleStatusChange(drive.id, e.target.value)}
                      sx={{ flex: 1, minWidth: 128 }}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <MenuItem key={s} value={s}>{s}</MenuItem>
                      ))}
                    </TextField>
                    {drive.status === 'ACTIVE' && (
                      <Button
                        size="small"
                        variant="outlined"
                        color={drive.acceptingApplications !== false ? 'warning' : 'success'}
                        onClick={async () => {
                          try {
                            const nextVal = drive.acceptingApplications === false;
                            await updateAcceptingApplications(drive.id, nextVal);
                            setSuccess(nextVal ? 'Applications reopened for this drive.' : 'New applications closed. Ongoing rounds continue normally.');
                            fetchDrives();
                          } catch {
                            setError('Failed to update application intake status.');
                          }
                        }}
                        sx={{ whiteSpace: 'nowrap', height: 40 }}
                      >
                        {drive.acceptingApplications !== false ? 'Close applications' : 'Reopen applications'}
                      </Button>
                    )}
                  </Stack>
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                  <Button
                    size="small"
                    endIcon={<ArrowForward />}
                    onClick={() => navigate(`/admin/hiring-drives/${drive.id}/candidates`)}
                  >
                    View Candidates
                  </Button>
                  <Box sx={{ display: 'flex', gap: 0.75 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Campaign fontSize="small" />}
                      onClick={() => openPostDialog(drive)}
                    >
                      {drive.publishedToBoard ? 'Edit Post' : 'Add Post'}
                    </Button>
                    {drive.publicSlug && drive.status === 'ACTIVE' && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          const url = `${window.location.origin}/apply/${drive.publicSlug}`;
                          navigator.clipboard?.writeText(url);
                          setSuccess('Public apply link copied to clipboard.');
                        }}
                      >
                        Copy Link
                      </Button>
                    )}
                  </Box>
                </CardActions>
              </Card>
            </Grid>
            );
          })}
        </Grid>
      )}

      <DataPagination {...pagination} />

      {/* Create Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Create Hiring Drive</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Role / Drive Title *"
              fullWidth
              placeholder="e.g. Junior Java Backend Engineer (2026)"
              {...register('title', { required: 'Title is required' })}
              error={Boolean(errors.title)}
              helperText={errors.title?.message}
            />
            <TextField
              label="Job Description * (used for public post, resume match & question generation)"
              fullWidth
              multiline
              rows={5}
              placeholder="Paste or write the full job description, responsibilities, and expectations..."
              {...register('jobDescription', { required: 'Job description is required' })}
              error={Boolean(errors.jobDescription)}
              helperText={errors.jobDescription?.message}
            />
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  REQUIRED SKILLS (TYPE &amp; PRESS ENTER OR PICK SUGGESTIONS)
                </Typography>
                <Button
                  size="small"
                  variant="text"
                  startIcon={<AutoAwesome fontSize="small" />}
                  disabled={suggestingSkills}
                  onClick={async () => {
                    setSuggestingSkills(true);
                    try {
                      const res = await suggestRequiredSkills({
                        title: watch('title') || '',
                        jobDescription: watch('jobDescription') || '',
                        query: '',
                      });
                      const list = res.data || [];
                      setSkillSuggestions(list);
                      if (list.length > 0 && selectedSkills.length === 0) {
                        setSelectedSkills(list.slice(0, 6));
                      }
                    } catch {
                      setError('Could not fetch skill suggestions right now.');
                    } finally {
                      setSuggestingSkills(false);
                    }
                  }}
                >
                  {suggestingSkills ? 'Suggesting...' : 'Suggest Skills from JD'}
                </Button>
              </Box>
              <Autocomplete
                multiple
                freeSolo
                options={skillSuggestions}
                value={selectedSkills}
                onChange={(_, newValue) => {
                  const cleaned = newValue
                    .map((v) => String(v).trim())
                    .filter(Boolean);
                  setSelectedSkills([...new Set(cleaned)]);
                }}
                onInputChange={(_, inputVal, reason) => {
                  if (reason !== 'input' || inputVal.trim().length < 2) return;
                  suggestRequiredSkills({
                    title: watch('title') || '',
                    jobDescription: watch('jobDescription') || '',
                    query: inputVal.trim(),
                  })
                    .then((res) => setSkillSuggestions(res.data || []))
                    .catch(() => {});
                }}
                renderTags={(value, getTagProps) =>
                  value.map((option, index) => (
                    <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} />
                  ))
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    size="small"
                    placeholder="Type a skill (e.g. Java, Figma, Selenium) and press Enter..."
                  />
                )}
              />
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Drive Open Date (Applications Start) *"
                type="date"
                fullWidth
                InputLabelProps={{ shrink: true }}
                {...register('startDate', { required: 'Open date is required' })}
                error={Boolean(errors.startDate)}
                helperText={errors.startDate?.message || 'Date when applications & hiring begin'}
              />
              <TextField
                label="Drive Close Date (Applications End) *"
                type="date"
                fullWidth
                InputLabelProps={{ shrink: true }}
                {...register('endDate', { required: 'Close date is required' })}
                error={Boolean(errors.endDate)}
                helperText={errors.endDate?.message || 'Last date for candidates to apply'}
              />
            </Stack>
            <Divider />
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={publishOnCreate}
                  onChange={(e) => setPublishOnCreate(e.target.checked)}
                />
              }
              label={<Typography variant="body2">Publish Hiring Post to Landing Page Careers Board (once ACTIVE)</Typography>}
            />
            {publishOnCreate && (
              <>
                <TextField
                  label="Public Post Headline"
                  fullWidth
                  size="small"
                  placeholder="e.g. Hiring Java Backend Engineers (2026 Batch)"
                  {...register('postTitle')}
                />
                <Stack direction="row" spacing={1.5}>
                  <TextField
                    label="Location"
                    fullWidth
                    size="small"
                    placeholder="e.g. Pune / Remote"
                    {...register('location')}
                  />
                  <TextField
                    label="Type"
                    fullWidth
                    size="small"
                    placeholder="e.g. Full-Time / Campus"
                    {...register('employmentType')}
                  />
                </Stack>
                <Stack direction="row" spacing={1.5}>
                  <TextField
                    label="Experience Range"
                    fullWidth
                    size="small"
                    placeholder="e.g. 0-2 years / 2-5 years"
                    {...register('experienceRange')}
                  />
                  <TextField
                    label="Salary Range"
                    fullWidth
                    size="small"
                    placeholder="e.g. ₹8 LPA - ₹14 LPA"
                    {...register('salaryRange')}
                  />
                </Stack>
                <TextField
                  label="Public Post Summary"
                  fullWidth
                  size="small"
                  multiline
                  rows={3}
                  {...register('postSummary')}
                />
                <TextField
                  label="Key Responsibilities"
                  fullWidth
                  size="small"
                  multiline
                  rows={3}
                  placeholder="• Design and build scalable APIs..."
                  {...register('keyResponsibilities')}
                />
                <TextField
                  label="Qualifications / Eligibility"
                  fullWidth
                  size="small"
                  multiline
                  rows={2}
                  placeholder="B.Tech/BE or equivalent, strong CS fundamentals..."
                  {...register('qualifications')}
                />
                <TextField
                  label="Other Details & Benefits"
                  fullWidth
                  size="small"
                  multiline
                  rows={2}
                  placeholder="Health insurance, hybrid work, joining bonus..."
                  {...register('otherDetails')}
                />
                <Divider />
                <Typography variant="caption" fontWeight={600} color="text.secondary">
                  CUSTOM APPLICATION FIELDS (OPTIONAL)
                </Typography>
                {createCustomFields.map((f, idx) => (
                  <Stack key={idx} direction="row" spacing={1} alignItems="center">
                    <TextField
                      size="small"
                      label="Field Label"
                      placeholder="e.g. GitHub URL / Notice Period"
                      fullWidth
                      value={f.label}
                      onChange={(e) => {
                        const copy = [...createCustomFields];
                        copy[idx] = { ...copy[idx], label: e.target.value };
                        setCreateCustomFields(copy);
                      }}
                    />
                    <TextField
                      select
                      size="small"
                      label="Type"
                      value={f.type}
                      onChange={(e) => {
                        const copy = [...createCustomFields];
                        copy[idx] = { ...copy[idx], type: e.target.value };
                        setCreateCustomFields(copy);
                      }}
                      sx={{ width: 120 }}
                    >
                      <MenuItem value="TEXT">Text</MenuItem>
                      <MenuItem value="NUMBER">Number</MenuItem>
                      <MenuItem value="URL">URL</MenuItem>
                      <MenuItem value="TEXTAREA">Long Text</MenuItem>
                    </TextField>
                    <FormControlLabel
                      control={
                        <Checkbox
                          size="small"
                          checked={f.required}
                          onChange={(e) => {
                            const copy = [...createCustomFields];
                            copy[idx] = { ...copy[idx], required: e.target.checked };
                            setCreateCustomFields(copy);
                          }}
                        />
                      }
                      label={<Typography variant="caption">Req</Typography>}
                    />
                    <IconButton
                      size="small"
                      onClick={() => setCreateCustomFields((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() =>
                    setCreateCustomFields((prev) => [
                      ...prev,
                      { key: `custom_${Date.now()}_${prev.length}`, label: '', type: 'TEXT', required: false },
                    ])
                  }
                >
                  + Add Custom Field
                </Button>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setCreateOpen(false); reset(); setCreateCustomFields([]); }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(handleCreate)} disabled={submitting}>
            {submitting ? <CircularProgress size={18} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Publish / Edit Public Hiring Post & Custom Fields Dialog */}
      <Dialog open={Boolean(postDrive)} onClose={() => setPostDrive(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Drive &amp; Public Hiring Post — {postDrive?.title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={postForm.publishedToBoard}
                  onChange={(e) => setPostForm((p) => ({ ...p, publishedToBoard: e.target.checked }))}
                />
              }
              label={<Typography variant="body2" fontWeight={500}>Show this drive on the HireFlow Public Careers Board</Typography>}
            />
            <TextField
              label="Drive Title"
              fullWidth
              size="small"
              required
              value={postForm.title}
              onChange={(e) => setPostForm((p) => ({ ...p, title: e.target.value }))}
            />
            <TextField
              label="Job Description (used for AI questions & JD Match)"
              fullWidth
              size="small"
              multiline
              rows={2}
              value={postForm.jobDescription}
              onChange={(e) => setPostForm((p) => ({ ...p, jobDescription: e.target.value }))}
            />
            <TextField
              label="Required Skills (comma-separated)"
              fullWidth
              size="small"
              value={postForm.requiredSkills}
              onChange={(e) => setPostForm((p) => ({ ...p, requiredSkills: e.target.value }))}
            />
            <Divider />
            <TextField
              label="Post Headline"
              fullWidth
              size="small"
              value={postForm.postTitle}
              onChange={(e) => setPostForm((p) => ({ ...p, postTitle: e.target.value }))}
            />
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="Location"
                fullWidth
                size="small"
                placeholder="e.g. Bengaluru / Hybrid"
                value={postForm.location}
                onChange={(e) => setPostForm((p) => ({ ...p, location: e.target.value }))}
              />
              <TextField
                label="Employment Type"
                fullWidth
                size="small"
                placeholder="e.g. Full-Time / Campus Drive"
                value={postForm.employmentType}
                onChange={(e) => setPostForm((p) => ({ ...p, employmentType: e.target.value }))}
              />
            </Stack>
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="Experience Range"
                fullWidth
                size="small"
                placeholder="e.g. 2 - 5 years"
                value={postForm.experienceRange}
                onChange={(e) => setPostForm((p) => ({ ...p, experienceRange: e.target.value }))}
              />
              <TextField
                label="Salary Range"
                fullWidth
                size="small"
                placeholder="e.g. ₹8 LPA - ₹14 LPA"
                value={postForm.salaryRange}
                onChange={(e) => setPostForm((p) => ({ ...p, salaryRange: e.target.value }))}
              />
            </Stack>
            <TextField
              label="Public Post Summary"
              fullWidth
              multiline
              rows={3}
              value={postForm.postSummary}
              onChange={(e) => setPostForm((p) => ({ ...p, postSummary: e.target.value }))}
            />
            <TextField
              label="Key Responsibilities"
              fullWidth
              multiline
              rows={3}
              placeholder="• Build and maintain core backend services..."
              value={postForm.keyResponsibilities}
              onChange={(e) => setPostForm((p) => ({ ...p, keyResponsibilities: e.target.value }))}
            />
            <TextField
              label="Qualifications / Eligibility"
              fullWidth
              multiline
              rows={2}
              value={postForm.qualifications}
              onChange={(e) => setPostForm((p) => ({ ...p, qualifications: e.target.value }))}
            />
            <TextField
              label="Other Details & Benefits"
              fullWidth
              multiline
              rows={2}
              value={postForm.otherDetails}
              onChange={(e) => setPostForm((p) => ({ ...p, otherDetails: e.target.value }))}
            />
            <Divider />
            <Typography variant="caption" fontWeight={600} color="text.secondary">
              CUSTOM APPLICATION FIELDS
            </Typography>
            {(postForm.customFields || []).map((f, idx) => (
              <Stack key={idx} direction="row" spacing={1} alignItems="center">
                <TextField
                  size="small"
                  label="Field Label"
                  fullWidth
                  value={f.label}
                  onChange={(e) => {
                    const copy = [...postForm.customFields];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setPostForm((p) => ({ ...p, customFields: copy }));
                  }}
                />
                <TextField
                  select
                  size="small"
                  label="Type"
                  value={f.type || 'TEXT'}
                  onChange={(e) => {
                    const copy = [...postForm.customFields];
                    copy[idx] = { ...copy[idx], type: e.target.value };
                    setPostForm((p) => ({ ...p, customFields: copy }));
                  }}
                  sx={{ width: 120 }}
                >
                  <MenuItem value="TEXT">Text</MenuItem>
                  <MenuItem value="NUMBER">Number</MenuItem>
                  <MenuItem value="URL">URL</MenuItem>
                  <MenuItem value="TEXTAREA">Long Text</MenuItem>
                </TextField>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={Boolean(f.required)}
                      onChange={(e) => {
                        const copy = [...postForm.customFields];
                        copy[idx] = { ...copy[idx], required: e.target.checked };
                        setPostForm((p) => ({ ...p, customFields: copy }));
                      }}
                    />
                  }
                  label={<Typography variant="caption">Req</Typography>}
                />
                <IconButton
                  size="small"
                  onClick={() =>
                    setPostForm((p) => ({
                      ...p,
                      customFields: p.customFields.filter((_, i) => i !== idx),
                    }))
                  }
                >
                  <DeleteOutline fontSize="small" />
                </IconButton>
              </Stack>
            ))}
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                setPostForm((p) => ({
                  ...p,
                  customFields: [
                    ...(p.customFields || []),
                    { key: `custom_${Date.now()}_${(p.customFields || []).length}`, label: '', type: 'TEXT', required: false },
                  ],
                }))
              }
            >
              + Add Custom Field
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="outlined" onClick={() => setPostDrive(null)}>Cancel</Button>
          <Button variant="contained" disabled={savingPost} onClick={handleSavePost}>
            {savingPost ? 'Saving...' : 'Save Hiring Post'}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminLayout>
  );
}

export default AdminHiringDrivesPage;
