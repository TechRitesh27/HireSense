import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Button, Card, CardContent, CardActions,
  Chip, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Grid, CircularProgress, Alert, Stack,
  IconButton, Tooltip, FormControlLabel, Checkbox, Divider,
} from '@mui/material';
import { Add, PeopleAlt, ArrowForward, Campaign } from '@mui/icons-material';
import { useForm, Controller } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout';
import { getHiringDrives, createHiringDrive, updateHiringDriveStatus, updateHiringDrivePost } from '../../api/hiringDriveApi';

const STATUS_COLORS = {
  DRAFT: 'default',
  ACTIVE: 'success',
  COMPLETED: 'info',
  CANCELLED: 'error',
};

const STATUS_OPTIONS = ['DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

function AdminHiringDrivesPage() {
  const navigate = useNavigate();
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [publishOnCreate, setPublishOnCreate] = useState(false);

  // Edit / Publish Hiring Post later dialog
  const [postDrive, setPostDrive] = useState(null);
  const [postForm, setPostForm] = useState({
    publishedToBoard: true,
    postTitle: '',
    location: '',
    employmentType: 'Full-Time',
    postSummary: '',
  });
  const [savingPost, setSavingPost] = useState(false);
  const [success, setSuccess] = useState('');

  const { register, handleSubmit, reset, control, formState: { errors } } = useForm();

  const fetchDrives = async () => {
    try {
      setLoading(true);
      const res = await getHiringDrives();
      setDrives(res.data);
    } catch {
      setError('Failed to load hiring drives.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDrives(); }, []);

  const handleCreate = async (data) => {
    setSubmitting(true);
    try {
      await createHiringDrive({ ...data, publishedToBoard: publishOnCreate });
      reset();
      setPublishOnCreate(false);
      setCreateOpen(false);
      setSuccess('Hiring drive created (1 credit deducted).');
      fetchDrives();
    } catch (err) {
      setError(err.response?.data || 'Failed to create hiring drive.');
    } finally {
      setSubmitting(false);
    }
  };

  const openPostDialog = (drive) => {
    setPostDrive(drive);
    setPostForm({
      publishedToBoard: drive.publishedToBoard || true,
      postTitle: drive.postTitle || drive.title || '',
      location: drive.location || '',
      employmentType: drive.employmentType || 'Full-Time',
      postSummary: drive.postSummary || drive.description || '',
    });
  };

  const handleSavePost = async () => {
    if (!postDrive) return;
    setSavingPost(true);
    try {
      await updateHiringDrivePost(postDrive.id, postForm);
      setSuccess(
        postForm.publishedToBoard
          ? `Published hiring post for "${postDrive.title}" to the public careers board.`
          : `Unpublished hiring post for "${postDrive.title}".`
      );
      setPostDrive(null);
      fetchDrives();
    } catch (err) {
      setError(err.response?.data || 'Failed to update hiring post.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleStatusChange = async (driveId, newStatus) => {
    try {
      await updateHiringDriveStatus(driveId, newStatus);
      fetchDrives();
    } catch (err) {
      setError(err.response?.data || 'Failed to update status.');
    }
  };

  return (
    <AdminLayout>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h5">Hiring Drives</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
          New Drive
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 6 }}>
          <CircularProgress />
        </Box>
      ) : drives.length === 0 ? (
        <Box sx={{ textAlign: 'center', mt: 8 }}>
          <Typography color="text.secondary">No hiring drives yet. Create one to get started.</Typography>
        </Box>
      ) : (
        <Grid container spacing={2}>
          {drives.map((drive) => (
            <Grid item xs={12} sm={6} md={4} key={drive.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, gap: 1 }}>
                    <Typography variant="h6" fontWeight={600} sx={{ fontSize: '1rem' }}>
                      {drive.title}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {drive.publishedToBoard && (
                        <Chip label="Public Post" color="primary" size="small" variant="outlined" />
                      )}
                      <Chip
                        label={drive.status}
                        color={STATUS_COLORS[drive.status]}
                        size="small"
                      />
                    </Box>
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, minHeight: 40 }}>
                    {drive.description || 'No description'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {drive.startDate} → {drive.endDate}
                  </Typography>

                  {/* Status change */}
                  <TextField
                    select
                    size="small"
                    label="Change Status"
                    value={drive.status}
                    onChange={(e) => handleStatusChange(drive.id, e.target.value)}
                    sx={{ mt: 2, width: '100%' }}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <MenuItem key={s} value={s}>{s}</MenuItem>
                    ))}
                  </TextField>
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
          ))}
        </Grid>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Hiring Drive</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Title"
              fullWidth
              {...register('title', { required: 'Title is required' })}
              error={Boolean(errors.title)}
              helperText={errors.title?.message}
            />
            <TextField
              label="Description"
              fullWidth
              multiline
              rows={2}
              {...register('description')}
            />
            <TextField
              label="Job Description (used for AI questions & JD Match)"
              fullWidth
              multiline
              rows={3}
              placeholder="Paste role responsibilities and expectations..."
              {...register('jobDescription')}
            />
            <TextField
              label="Required Skills (comma-separated)"
              fullWidth
              placeholder="e.g. Java, Spring Boot, PostgreSQL, React"
              {...register('requiredSkills')}
            />
            <TextField
              label="Start Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              {...register('startDate', { required: 'Start date is required' })}
              error={Boolean(errors.startDate)}
              helperText={errors.startDate?.message}
            />
            <TextField
              label="End Date"
              type="date"
              fullWidth
              InputLabelProps={{ shrink: true }}
              {...register('endDate', { required: 'End date is required' })}
              error={Boolean(errors.endDate)}
              helperText={errors.endDate?.message}
            />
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
                <TextField
                  label="Public Post Summary"
                  fullWidth
                  size="small"
                  multiline
                  rows={2}
                  {...register('postSummary')}
                />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setCreateOpen(false); reset(); }}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmit(handleCreate)} disabled={submitting}>
            {submitting ? <CircularProgress size={18} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Publish / Edit Public Hiring Post Dialog */}
      <Dialog open={Boolean(postDrive)} onClose={() => setPostDrive(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Manage Public Hiring Post — {postDrive?.title}</DialogTitle>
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
            <TextField
              label="Public Post Summary"
              fullWidth
              multiline
              rows={3}
              value={postForm.postSummary}
              onChange={(e) => setPostForm((p) => ({ ...p, postSummary: e.target.value }))}
            />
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
