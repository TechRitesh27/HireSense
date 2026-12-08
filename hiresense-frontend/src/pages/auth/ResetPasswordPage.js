import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Stack,
  InputAdornment,
  IconButton,
} from '@mui/material';
import { LockReset, Visibility, VisibilityOff, ArrowBack } from '@mui/icons-material';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { forgotPassword, resetPassword } from '../../api/authApi';
import { tokens } from '../../theme/theme';

function ResetPasswordPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setSendingOtp(true);
    try {
      const res = await forgotPassword(trimmedEmail);
      setOtpSent(true);
      setInfo(res.data?.message || 'A 6-digit password reset OTP has been sent to your email.');
      setOtpCooldown(res.data?.resendAfterSeconds || 60);
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data || 'Failed to send reset OTP.';
      setError(typeof msg === 'string' ? msg : 'Failed to send reset OTP.');
      if (err.response?.status === 429 && err.response?.data?.retryAfterSeconds) {
        setOtpCooldown(err.response.data.retryAfterSeconds);
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!email.trim()) {
      setError('Email is required.');
      return;
    }
    if (!otpCode.trim()) {
      setError('Enter the 6-digit OTP sent to your email.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPassword({
        email: email.trim(),
        otpCode: otpCode.trim(),
        newPassword,
      });
      setSuccess(true);
      setInfo(res.data?.message || 'Password reset successfully. You can now sign in.');
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data || 'Failed to reset password.';
      setError(typeof msg === 'string' ? msg : 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: tokens.bg,
        p: 2,
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 440 }}>
        <Box sx={{ mb: 1.5 }}>
          <Button
            component={RouterLink}
            to="/login"
            size="small"
            startIcon={<ArrowBack fontSize="small" />}
            sx={{ color: 'text.secondary' }}
          >
            Back to Sign In
          </Button>
        </Box>

        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography
            variant="h4"
            color="primary"
            fontWeight={700}
            gutterBottom
            sx={{ cursor: 'pointer' }}
            onClick={() => navigate('/')}
          >
            HireFlow
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Reset your account password
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: 4 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <LockReset color="primary" />
              <Typography variant="h5">Reset Password</Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Enter your registered email to receive a 6-digit verification OTP, then choose a new password.
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            {info && (
              <Alert severity={success ? 'success' : 'info'} sx={{ mb: 2 }}>
                {info}
              </Alert>
            )}

            {success ? (
              <Button
                variant="contained"
                fullWidth
                size="large"
                onClick={() => navigate('/login', { replace: true })}
              >
                Go to Sign In
              </Button>
            ) : (
              <Box component="form" onSubmit={handleResetPassword} noValidate>
                <Stack spacing={2}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                    <TextField
                      label="Email Address *"
                      type="email"
                      size="small"
                      fullWidth
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={submitting}
                    />
                    <Button
                      variant={otpSent ? 'outlined' : 'contained'}
                      onClick={handleSendOtp}
                      disabled={sendingOtp || otpCooldown > 0 || submitting}
                      sx={{ whiteSpace: 'nowrap', minWidth: 132 }}
                    >
                      {sendingOtp
                        ? 'Sending...'
                        : otpCooldown > 0
                        ? `Resend (${otpCooldown}s)`
                        : otpSent
                        ? 'Resend OTP'
                        : 'Send OTP'}
                    </Button>
                  </Stack>

                  {!otpSent && (
                    <Box sx={{ textAlign: 'right' }}>
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => setOtpSent(true)}
                      >
                        Already have an OTP?
                      </Button>
                    </Box>
                  )}

                  {otpSent && (
                    <>
                      <TextField
                        label="6-Digit OTP Code *"
                        size="small"
                        fullWidth
                        placeholder="e.g. 123456"
                        inputProps={{ maxLength: 6, inputMode: 'numeric', pattern: '[0-9]*' }}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        disabled={submitting}
                      />

                      <TextField
                        label="New Password *"
                        type={showPassword ? 'text' : 'password'}
                        size="small"
                        fullWidth
                        helperText="Minimum 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        disabled={submitting}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                onClick={() => setShowPassword((prev) => !prev)}
                                edge="end"
                                size="small"
                              >
                                {showPassword ? <VisibilityOff /> : <Visibility />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        }}
                      />

                      <TextField
                        label="Confirm New Password *"
                        type={showPassword ? 'text' : 'password'}
                        size="small"
                        fullWidth
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={submitting}
                      />

                      <Button
                        type="submit"
                        variant="contained"
                        fullWidth
                        size="large"
                        disabled={submitting}
                        sx={{ mt: 1, py: 1.3 }}
                      >
                        {submitting ? <CircularProgress size={22} color="inherit" /> : 'Reset Password'}
                      </Button>
                    </>
                  )}
                </Stack>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}

export default ResetPasswordPage;
