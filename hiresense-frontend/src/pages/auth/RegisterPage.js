import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
  Stack,
} from '@mui/material';
import { useNavigate, useSearchParams, Link as RouterLink } from 'react-router-dom';
import { ArrowBack } from '@mui/icons-material';
import {
  registerCompanySelfService,
  registerMemberByDomain,
  registerCandidateSelfService,
} from '../../api/authApi';
import { useAuth } from '../../context/AuthContext';
import { REGEX } from '../../utils/validation';
import { tokens } from '../../theme/theme';

function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginUser } = useAuth();

  const initialTab = searchParams.get('tab') || 'company';
  const [tab, setTab] = useState(
    ['company', 'domain', 'candidate'].includes(initialTab) ? initialTab : 'company'
  );

  const [form, setForm] = useState({
    companyName: '',
    companyAddress: '',
    fullName: '',
    email: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!REGEX.NAME.test(form.fullName.trim())) {
      setError('Enter a valid full name (2-100 letters/spaces).');
      return;
    }
    if (!REGEX.EMAIL.test(form.email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (tab === 'company' && (!form.companyName.trim() || !form.companyAddress.trim())) {
      setError('Company name and address are required.');
      return;
    }
    setLoading(true);
    try {
      if (tab === 'company') {
        const res = await registerCompanySelfService({
          companyName: form.companyName,
          companyAddress: form.companyAddress,
          fullName: form.fullName,
          email: form.email,
          password: form.password,
        });
        loginUser(res.data.token, res.data.user);
        navigate('/admin/hiring-drives', { replace: true });
      } else if (tab === 'domain') {
        await registerMemberByDomain({
          fullName: form.fullName,
          email: form.email,
          password: form.password,
        });
        navigate(`/activate-account?email=${encodeURIComponent(form.email)}`, { replace: true });
      } else {
        const res = await registerCandidateSelfService({
          fullName: form.fullName,
          email: form.email,
          password: form.password,
        });
        loginUser(res.data.token, res.data.user);
        navigate('/candidate/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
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
      <Box sx={{ width: '100%', maxWidth: 480 }}>
        <Box sx={{ mb: 1.5 }}>
          <Button
            component={RouterLink}
            to="/"
            size="small"
            startIcon={<ArrowBack fontSize="small" />}
            sx={{ color: 'text.secondary' }}
          >
            Back to Home
          </Button>
        </Box>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography
            variant="h4"
            fontWeight={700}
            sx={{ cursor: 'pointer' }}
            onClick={() => navigate('/')}
          >
            HireFlow
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Create your organization, join via corporate domain, or sign up as a candidate
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Tabs
              value={tab}
              onChange={(_, v) => { setTab(v); setError(''); }}
              variant="fullWidth"
              sx={{ mb: 3, borderBottom: `1px solid ${tokens.border}` }}
            >
              <Tab value="company" label="Company" />
              <Tab value="domain" label="Work Domain" />
              <Tab value="candidate" label="Candidate" />
            </Tabs>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {tab === 'domain' && (
              <Alert severity="info" sx={{ mb: 2 }}>
                Enter your corporate email (e.g. <b>you@company.com</b>) to automatically join your company as an Interviewer after 6-digit OTP verification.
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit} noValidate>
              <Stack spacing={2}>
                {tab === 'company' && (
                  <>
                    <TextField
                      label="Company Name"
                      fullWidth
                      required
                      value={form.companyName}
                      onChange={handleChange('companyName')}
                    />
                    <TextField
                      label="Company Address"
                      fullWidth
                      required
                      value={form.companyAddress}
                      onChange={handleChange('companyAddress')}
                    />
                  </>
                )}

                <TextField
                  label="Full Name"
                  fullWidth
                  required
                  value={form.fullName}
                  onChange={handleChange('fullName')}
                />
                <TextField
                  label={tab === 'candidate' ? 'Email Address' : 'Work Email'}
                  type="email"
                  fullWidth
                  required
                  value={form.email}
                  onChange={handleChange('email')}
                />
                <TextField
                  label="Password (min 6 chars)"
                  type="password"
                  fullWidth
                  required
                  value={form.password}
                  onChange={handleChange('password')}
                />

                <Button type="submit" variant="contained" size="large" disabled={loading}>
                  {loading ? <CircularProgress size={20} color="inherit" /> : (
                    tab === 'company'
                      ? 'Create Company (3 Free Credits)'
                      : tab === 'domain'
                      ? 'Join Organization & Send OTP'
                      : 'Create Candidate Account'
                  )}
                </Button>

                <Box sx={{ textAlign: 'center', pt: 0.5 }}>
                  <Typography variant="body2" color="text.secondary">
                    Already have an account?{' '}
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

export default RegisterPage;
