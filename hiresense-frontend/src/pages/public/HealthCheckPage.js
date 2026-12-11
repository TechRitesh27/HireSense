import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, Stack, Typography,
} from '@mui/material';
import { CheckCircle, ErrorOutline, Refresh } from '@mui/icons-material';
import axiosInstance from '../../api/axiosInstance';

function HealthCheckPage() {
  const [statusData, setStatusData] = useState(null);
  const [latencyMs, setLatencyMs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    const start = performance.now();
    try {
      const res = await axiosInstance.get('/public/health');
      setLatencyMs(Math.round(performance.now() - start));
      setStatusData(res.data);
    } catch (err) {
      setLatencyMs(Math.round(performance.now() - start));
      setStatusData(err.response?.data || null);
      setError(err.response?.data?.database === 'DOWN'
        ? 'Backend is reachable, but database connection is down.'
        : 'Backend API is unreachable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const isUp = statusData?.status === 'UP' && !error;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
      <Card variant="outlined" sx={{ maxWidth: 480, width: '100%' }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
              <Typography variant="h6" fontWeight={700}>HireFlow System Health</Typography>
              <Typography variant="caption" color="text.secondary">
                Live API &amp; Database connectivity check
              </Typography>
            </Box>
            {loading ? (
              <CircularProgress size={24} />
            ) : (
              <Chip
                icon={isUp ? <CheckCircle /> : <ErrorOutline />}
                label={isUp ? 'SYSTEM UP' : 'UNHEALTHY'}
                color={isUp ? 'success' : 'error'}
                sx={{ fontWeight: 700 }}
              />
            )}
          </Box>

          <Divider sx={{ mb: 2 }} />

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Stack spacing={1.25} sx={{ mb: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Backend Service</Typography>
              <Typography variant="body2" fontWeight={600}>
                {statusData?.service || 'hiresense-backend'} ({isUp || statusData ? 'UP' : 'DOWN'})
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">PostgreSQL Database</Typography>
              <Chip
                size="small"
                label={statusData?.database || (error ? 'UNKNOWN' : 'CHECKING')}
                color={statusData?.database === 'UP' ? 'success' : 'error'}
                variant="outlined"
              />
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Response Latency</Typography>
              <Typography variant="body2" fontWeight={600}>
                {latencyMs != null ? `${latencyMs} ms` : '—'}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">Checked At</Typography>
              <Typography variant="caption" color="text.secondary">
                {statusData?.timestamp || '—'}
              </Typography>
            </Box>
          </Stack>

          <Button
            fullWidth
            variant="contained"
            startIcon={<Refresh />}
            disabled={loading}
            onClick={checkHealth}
          >
            {loading ? 'Checking...' : 'Re-check Health'}
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}

export default HealthCheckPage;
