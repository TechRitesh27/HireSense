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
} from '@mui/material';
import { VerifiedUser } from '@mui/icons-material';
import { useNavigate, useSearchParams, Link as RouterLink } from 'react-router-dom';
import { activateAccount, resendOtp } from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import { tokens } from '../../theme/theme';

function ActivateAccountPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginUser } = useAuth();

  const inviteToken = searchParams.get('token') || '';
  const isSelfRegistered = searchParams.get('registered') === '1';
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => {
      setOtpCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!email.trim()) {
      setError('Email is required.');
      return;
    }
    if (!inviteToken && !otpCode.trim()) {
      setError('Enter the 6-digit OTP sent to your email.');
      return;
    }
    if (!isSelfRegistered) {
      if (newPassword.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const res = await activateAccount({
        email: email.trim(),
        otpCode: otpCode.trim() || null,
        inviteToken: inviteToken || null,
        newPassword: newPassword || null,
      });
      const { token, user } = res.data;
      loginUser(token, user);

      if (user.role === 'BADGE_REVIEWER') {
        navigate('/appeals', { replace: true });
      } else if (user.role === 'COMPANY_ADMIN') {
        navigate('/admin/hiring-drives', { replace: true });
      } else if (user.role === 'INTERVIEWER') {
        navigate('/interviewer/assignments', { replace: true });
      } else if (user.role === 'CANDIDATE') {
        navigate('/candidate/dashboard', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data || 'Activation failed. Verify your email and OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email.trim()) {
      setError('Enter your email first to resend OTP.');
      return;
    }
    setResending(true);
    setError('');
    setInfo('');
    try {
      const res = await resendOtp(email.trim());
      setInfo(res.data?.message || 'A new 6-digit OTP has been queued for your email.');
      if (res.data?.resendAfterSeconds) {
        setOtpCooldown(Number(res.data.resendAfterSeconds));
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.resendAfterSeconds) {
        setOtpCooldown(Number(data.resendAfterSeconds));
      }
      setError(data?.message || data || 'Failed to resend OTP.');
    } finally {
      setResending(false);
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
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <VerifiedUser sx={{ fontSize: 36, color: tokens.primary, mb: 0.5 }} />
          <Typography variant="h5" fontWeight={700}>
            Activate Your HireFlow Account
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Verify your email with the 6-digit OTP or invite link and set your own password.
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: 4 }}>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {info && <Alert severity="success" sx={{ mb: 2 }}>{info}</Alert>}
            {isSelfRegistered && !inviteToken && (
              <Alert severity="info" sx={{ mb: 2 }}>
                A 6-digit verification OTP has been sent to <b>{email || 'your email'}</b>. Enter it below to verify your email and sign in.
              </Alert>
            )}
            {inviteToken && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Invite link detected. Set your password below to activate your account.
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2}>
                <TextField
                  label="Email Address"
                  type="email"
                  fullWidth
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                {!inviteToken && (
                  <TextField
                    label="6-Digit Verification OTP"
                    fullWidth
                    placeholder="e.g. 482910"
                    inputProps={{ maxLength: 6, inputMode: 'numeric', pattern: '[0-9]*' }}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                )}
                {!isSelfRegistered && (
                  <>
                    <TextField
                      label="New Password"
                      type="password"
                      fullWidth
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <TextField
                      label="Confirm Password"
                      type="password"
                      fullWidth
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </>
                )}
                <Button type="submit" variant="contained" size="large" disabled={loading}>
                  {loading ? <CircularProgress size={20} color="inherit" /> : 'Verify & Activate Account'}
                </Button>
                <Button variant="outlined" size="small" disabled={resending || otpCooldown > 0} onClick={handleResendOtp}>
                  {resending ? 'Sending OTP...' : otpCooldown > 0 ? `Resend OTP (${otpCooldown}s)` : 'Resend 6-Digit OTP'}
                </Button>
                <Box sx={{ textAlign: 'center', pt: 0.5 }}>
                  <Typography variant="body2" color="text.secondary">
                    Already activated?{' '}
                    <RouterLink to="/login" style={{ color: tokens.primary, fontWeight: 500 }}>
                      Sign In
                    </RouterLink>
                  </Typography>
                </Box>
              </Stack>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}

export default ActivateAccountPage;
