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
  InputAdornment,
  IconButton,
} from '@mui/material';
import { Visibility, VisibilityOff, ArrowBack } from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { useNavigate, useLocation, Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { login } from '../../api/authApi';

function LoginPage() {
  const { loginUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');
    try {
      const res = await login(data.email, data.password);
      const { token, user } = res.data;
      loginUser(token, user);

      // Redirect based on role
      const from = location.state?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else if (user.role === 'SUPER_ADMIN') {
        navigate('/super-admin/companies', { replace: true });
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
      setError(err.response?.data || 'Login failed. Please check your credentials.');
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
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 420 }}>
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
        {/* Logo / Title */}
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
            Interview Intelligence System
          </Typography>
        </Box>

        <Card>
          <CardContent sx={{ p: 4 }}>
            <Typography variant="h5" gutterBottom>
              Sign In
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Enter your credentials to continue
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
              <TextField
                label="Email"
                type="email"
                fullWidth
                margin="normal"
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address',
                  },
                })}
                error={Boolean(errors.email)}
                helperText={errors.email?.message}
              />

              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                fullWidth
                margin="normal"
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 6, message: 'Minimum 6 characters' },
                })}
                error={Boolean(errors.password)}
                helperText={errors.password?.message}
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

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
                <Typography variant="body2" color="text.secondary">
                  <RouterLink to="/forgot-password" style={{ fontWeight: 500, color: 'inherit', textDecoration: 'none' }}>
                    Forgot password?
                  </RouterLink>
                </Typography>
              </Box>

              <Button
                type="submit"
                variant="contained"
                fullWidth
                size="large"
                disabled={loading}
                sx={{ mt: 2.5, py: 1.4 }}
              >
                {loading ? <CircularProgress size={22} color="inherit" /> : 'Sign In'}
              </Button>

              <Box sx={{ textAlign: 'center', mt: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  New to HireFlow?{' '}
                  <RouterLink to="/register" style={{ fontWeight: 500, color: 'inherit' }}>
                    Create an account
                  </RouterLink>
                  {' · '}
                  <RouterLink to="/activate-account" style={{ fontWeight: 500, color: 'inherit' }}>
                    Activate OTP
                  </RouterLink>
                </Typography>
              </Box>

              {/* Google OAuth temporarily disabled */}
              {/* <Divider sx={{ my: 3 }}>or</Divider>

              <Button
                component="a"
                href={googleLoginUrl}
                variant="outlined"
                fullWidth
                size="large"
              >
                Continue with Google
              </Button> */}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}

export default LoginPage;
