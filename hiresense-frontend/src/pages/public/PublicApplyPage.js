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
  Divider,
} from '@mui/material';
import { CheckCircleOutline, VerifiedUser, ArrowBack } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  getPublicDrive,
  sendApplicantOtp,
  verifyApplicantOtp,
  submitPublicApplication,
} from '../../api/publicApi';
import { tokens } from '../../theme/theme';

function PublicApplyPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [drive, setDrive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Email OTP Verification state
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [otpMessage, setOtpMessage] = useState('');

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

  const handleSendOtp = async () => {
    if (!email.trim()) {
      setSubmitError('Please enter your email address first.');
      return;
    }
    setSendingOtp(true);
    setSubmitError('');
    setOtpMessage('');
    try {
      const res = await sendApplicantOtp(email.trim());
      setOtpSent(true);
      setOtpMessage(res.data?.message || '6-digit OTP sent to your email.');
    } catch (err) {
      setSubmitError(err.response?.data || 'Failed to send verification OTP.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode.trim()) {
      setSubmitError('Enter the 6-digit OTP.');
      return;
    }
    setVerifyingOtp(true);
    setSubmitError('');
    try {
      const res = await verifyApplicantOtp(email.trim(), otpCode.trim());
      setVerificationToken(res.data.verificationToken);
      setOtpMessage('Email verified! Complete your application below.');
    } catch (err) {
      setSubmitError(err.response?.data || 'Invalid or expired OTP.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const onSubmit = async (data) => {
    if (!verificationToken) {
      setSubmitError('Please verify your email with the 6-digit OTP first.');
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      await submitPublicApplication(slug, {
        ...data,
        email: email.trim(),
        verificationToken,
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
      <Box sx={{ maxWidth: 660, mx: 'auto' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Button size="small" startIcon={<ArrowBack />} onClick={() => navigate('/')}>
            All Hiring Posts
          </Button>
          <Typography variant="subtitle1" fontWeight={700}>HireFlow</Typography>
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
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Thank you for applying for <b>{drive.postTitle || drive.title}</b> at <b>{drive.companyName}</b>.
                You can sign up for the Candidate Portal with <b>{email}</b> to track your status and take assessments.
              </Typography>
              <Button variant="contained" onClick={() => navigate('/register?tab=candidate')}>
                Open Candidate Portal
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                <Typography variant="overline" color="text.secondary">
                  {drive.companyName}
                </Typography>
                {drive.employmentType && <Chip label={drive.employmentType} size="small" variant="outlined" />}
              </Box>
              <Typography variant="h5" fontWeight={700} gutterBottom>
                {drive.postTitle || drive.title}
              </Typography>
              {(drive.postSummary || drive.jobDescription) && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                  {drive.postSummary || drive.jobDescription}
                </Typography>
              )}
              {drive.requiredSkills && (
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 3 }}>
                  {drive.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean).map((skill) => (
                    <Chip key={skill} label={skill} size="small" variant="outlined" />
                  ))}
                </Box>
              )}

              <Divider sx={{ my: 2.5 }} />

              {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
              {otpMessage && <Alert severity="success" sx={{ mb: 2 }}>{otpMessage}</Alert>}

              {/* Step 1: Email + 6-digit OTP Verification */}
              <Box sx={{ mb: 3, p: 2, borderRadius: 2, bgcolor: tokens.bg, border: `1px solid ${tokens.border}` }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <VerifiedUser fontSize="small" color={verificationToken ? 'success' : 'action'} />
                  <Typography variant="subtitle2" fontWeight={600}>
                    Step 1: Verify Your Email with 6-Digit OTP
                  </Typography>
                </Box>
                <Stack spacing={1.5}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                    <TextField
                      label="Email Address"
                      type="email"
                      size="small"
                      fullWidth
                      disabled={Boolean(verificationToken)}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <Button
                      variant="outlined"
                      disabled={sendingOtp || Boolean(verificationToken)}
                      onClick={handleSendOtp}
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      {sendingOtp ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send OTP'}
                    </Button>
                  </Stack>

                  {otpSent && !verificationToken && (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                      <TextField
                        label="Enter 6-Digit OTP"
                        size="small"
                        fullWidth
                        placeholder="e.g. 123456"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                      />
                      <Button
                        variant="contained"
                        disabled={verifyingOtp}
                        onClick={handleVerifyOtp}
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        {verifyingOtp ? 'Verifying...' : 'Verify OTP'}
                      </Button>
                    </Stack>
                  )}
                </Stack>
              </Box>

              {/* Step 2: Application Form (enabled once email is verified) */}
              <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 1.5 }}>
                  Step 2: Application Details
                </Typography>
                <Stack spacing={2}>
                  <TextField
                    label="Full Name"
                    fullWidth
                    disabled={!verificationToken}
                    {...register('fullName', { required: 'Full name is required' })}
                    error={Boolean(errors.fullName)}
                    helperText={errors.fullName?.message}
                  />
                  <TextField
                    label="Phone"
                    fullWidth
                    disabled={!verificationToken}
                    {...register('phone', { required: 'Phone is required' })}
                    error={Boolean(errors.phone)}
                    helperText={errors.phone?.message}
                  />
                  <TextField
                    label="College / University"
                    fullWidth
                    disabled={!verificationToken}
                    {...register('collegeName', { required: 'College name is required' })}
                    error={Boolean(errors.collegeName)}
                    helperText={errors.collegeName?.message}
                  />
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                    <TextField
                      label="Degree (e.g. B.Tech)"
                      fullWidth
                      disabled={!verificationToken}
                      {...register('degree', { required: 'Degree is required' })}
                      error={Boolean(errors.degree)}
                      helperText={errors.degree?.message}
                    />
                    <TextField
                      label="Branch (e.g. CSE)"
                      fullWidth
                      disabled={!verificationToken}
                      {...register('branch', { required: 'Branch is required' })}
                      error={Boolean(errors.branch)}
                      helperText={errors.branch?.message}
                    />
                  </Stack>
                  <TextField
                    label="Graduation Year"
                    type="number"
                    fullWidth
                    disabled={!verificationToken}
                    {...register('graduationYear', { required: 'Graduation year is required' })}
                    error={Boolean(errors.graduationYear)}
                    helperText={errors.graduationYear?.message}
                  />
                  <TextField
                    label="Resume Link (Google Drive / OneDrive / Public PDF URL)"
                    fullWidth
                    disabled={!verificationToken}
                    placeholder="https://drive.google.com/file/d/..."
                    {...register('resumeUrl', { required: 'Resume URL is required' })}
                    error={Boolean(errors.resumeUrl)}
                    helperText={errors.resumeUrl?.message}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={!verificationToken || submitting}
                  >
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
