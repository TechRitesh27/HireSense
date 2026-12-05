import React, { useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  CircularProgress,
  Stack,
  Chip,
} from '@mui/material';
import { CheckCircleOutline } from '@mui/icons-material';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { getPublicDrive, submitPublicApplication } from '../../api/publicApi';
import { tokens } from '../../theme/theme';

function PublicApplyPage() {
  const { slug } = useParams();
  const [drive, setDrive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm();

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await getPublicDrive(slug);
        setDrive(res.data);
      } catch (err) {
        setLoadError(
          err.response?.data || 'This hiring drive is not available or is no longer accepting applications.'
        );
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [slug]);

  const onSubmit = async (data) => {
    setSubmitting(true);
    setSubmitError('');
    try {
      await submitPublicApplication(slug, {
        ...data,
        graduationYear: parseInt(data.graduationYear, 10),
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err.response?.data || 'Failed to submit application. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: tokens.bg }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: tokens.bg, py: 5, px: 2 }}>
      <Box sx={{ maxWidth: 640, mx: 'auto' }}>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography variant="h5" fontWeight={700} letterSpacing="-0.025em">
            HireFlow
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Candidate Application Portal
          </Typography>
        </Box>

        {loadError ? (
          <Alert severity="error">{loadError}</Alert>
        ) : submitted ? (
          <Card>
            <CardContent sx={{ p: 4, textAlign: 'center' }}>
              <CheckCircleOutline sx={{ fontSize: 48, color: 'success.main', mb: 1.5 }} />
              <Typography variant="h6" gutterBottom>
                Application Submitted
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Thank you for applying for <b>{drive.title}</b> at <b>{drive.companyName}</b>.
                Our recruitment team will review your profile and reach out with next steps.
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Typography variant="overline" color="text.secondary">
                {drive.companyName}
              </Typography>
              <Typography variant="h5" fontWeight={700} gutterBottom>
                {drive.title}
              </Typography>
              {drive.jobDescription && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                  {drive.jobDescription}
                </Typography>
              )}
              {drive.requiredSkills && (
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 3 }}>
                  {drive.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean).map((skill) => (
                    <Chip key={skill} label={skill} size="small" variant="outlined" />
                  ))}
                </Box>
              )}

              {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}

              <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
                <Stack spacing={2}>
                  <TextField
                    label="Full Name"
                    fullWidth
                    {...register('fullName', { required: 'Full name is required' })}
                    error={Boolean(errors.fullName)}
                    helperText={errors.fullName?.message}
                  />
                  <TextField
                    label="Email"
                    type="email"
                    fullWidth
                    {...register('email', { required: 'Email is required' })}
                    error={Boolean(errors.email)}
                    helperText={errors.email?.message}
                  />
                  <TextField
                    label="Phone"
                    fullWidth
                    {...register('phone', { required: 'Phone is required' })}
                    error={Boolean(errors.phone)}
                    helperText={errors.phone?.message}
                  />
                  <TextField
                    label="College / University"
                    fullWidth
                    {...register('collegeName', { required: 'College name is required' })}
                    error={Boolean(errors.collegeName)}
                    helperText={errors.collegeName?.message}
                  />
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      label="Degree (e.g. B.Tech)"
                      fullWidth
                      {...register('degree', { required: 'Degree is required' })}
                      error={Boolean(errors.degree)}
                      helperText={errors.degree?.message}
                    />
                    <TextField
                      label="Branch (e.g. CSE)"
                      fullWidth
                      {...register('branch', { required: 'Branch is required' })}
                      error={Boolean(errors.branch)}
                      helperText={errors.branch?.message}
                    />
                  </Stack>
                  <TextField
                    label="Graduation Year"
                    type="number"
                    fullWidth
                    {...register('graduationYear', { required: 'Graduation year is required' })}
                    error={Boolean(errors.graduationYear)}
                    helperText={errors.graduationYear?.message}
                  />
                  <TextField
                    label="Resume Link (Google Drive / OneDrive / Public PDF URL)"
                    fullWidth
                    placeholder="https://drive.google.com/file/d/..."
                    {...register('resumeUrl', { required: 'Resume URL is required' })}
                    error={Boolean(errors.resumeUrl)}
                    helperText={errors.resumeUrl?.message}
                  />
                  <Button type="submit" variant="contained" size="large" disabled={submitting}>
                    {submitting ? 'Submitting...' : 'Submit Application'}
                  </Button>
                </Stack>
              </Box>
            </CardContent>
          </Card>
        )}
      </Box>
    </Box>
  );
}

export default PublicApplyPage;
