import React from 'react';
import { Box, Card, CardContent, Grid, LinearProgress, Skeleton, Stack, Typography } from '@mui/material';

/**
 * Unified skeleton & progress loader for HireFlow pages and sections.
 * Prevents blank screens or lonely spinners so pages feel responsive and structured while loading.
 *
 * Variants:
 * - 'fullscreen': Centered branded loader for route lazy-loading and OAuth callbacks
 * - 'cards': Header + 3-column card grid (Hiring Drives, Candidate Portal, Document Studio, Companies)
 * - 'table': Header + toolbar + table rows (Candidates, Rankings, Interviewers, Team Roles, Leaderboard)
 * - 'dashboard': Header + KPI stat cards + chart/panel blocks (Billing, Operations, SuperAdmin Dashboard)
 * - 'detail': Breadcrumb + hero summary card + split content cards (Candidate Detail, Interview Session, Assessment, AI Interview, Public Apply)
 * - 'list': Header + stacked list cards (Rounds, Assignments, Offers & BGV, Health Check)
 */
function PageLoader({ variant = 'list', message = 'Loading...' }) {
  if (variant === 'fullscreen') {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          px: 3,
        }}
      >
        <Box sx={{ width: '100%', maxWidth: 320, textAlign: 'center' }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2,
              bgcolor: '#111827',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '1rem',
              letterSpacing: '-0.02em',
              mb: 2,
            }}
          >
            HF
          </Box>
          <Typography variant="subtitle1" fontWeight={700} color="text.primary" sx={{ mb: 0.5 }}>
            HireFlow
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {message}
          </Typography>
          <LinearProgress sx={{ borderRadius: 2, height: 5 }} />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%' }}>
      {/* Subtle top progress bar + status text */}
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2.5 }}>
        <Box sx={{ flex: 1 }}>
          <LinearProgress sx={{ borderRadius: 2, height: 3 }} />
        </Box>
        {message && (
          <Typography variant="caption" color="text.secondary" fontWeight={500} sx={{ whiteSpace: 'nowrap' }}>
            {message}
          </Typography>
        )}
      </Stack>

      {variant === 'cards' && (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
            <Box>
              <Skeleton variant="text" width={220} height={34} />
              <Skeleton variant="text" width={320} height={20} />
            </Box>
            <Skeleton variant="rounded" width={140} height={38} />
          </Stack>
          <Grid container spacing={2.5}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Grid item xs={12} sm={6} md={4} key={i}>
                <Card variant="outlined" sx={{ borderRadius: 2 }}>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" sx={{ mb: 1.5 }}>
                      <Skeleton variant="rounded" width={80} height={22} />
                      <Skeleton variant="circular" width={24} height={24} />
                    </Stack>
                    <Skeleton variant="text" width="75%" height={28} />
                    <Skeleton variant="text" width="95%" height={18} />
                    <Skeleton variant="text" width="60%" height={18} sx={{ mb: 2 }} />
                    <Stack direction="row" spacing={1}>
                      <Skeleton variant="rounded" width={90} height={30} />
                      <Skeleton variant="rounded" width={90} height={30} />
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </>
      )}

      {variant === 'table' && (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
            <Box>
              <Skeleton variant="text" width={200} height={34} />
              <Skeleton variant="text" width={300} height={20} />
            </Box>
            <Stack direction="row" spacing={1}>
              <Skeleton variant="rounded" width={110} height={36} />
              <Skeleton variant="rounded" width={130} height={36} />
            </Stack>
          </Stack>
          <Card variant="outlined" sx={{ borderRadius: 2 }}>
            <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Stack direction="row" spacing={2}>
                <Skeleton variant="rounded" width={240} height={36} />
                <Skeleton variant="rounded" width={140} height={36} />
                <Skeleton variant="rounded" width={140} height={36} />
              </Stack>
            </Box>
            <Box sx={{ p: 2 }}>
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <Stack
                  key={row}
                  direction="row"
                  alignItems="center"
                  spacing={2}
                  sx={{
                    py: 1.5,
                    borderBottom: row < 5 ? '1px solid' : 'none',
                    borderColor: 'divider',
                  }}
                >
                  <Skeleton variant="circular" width={34} height={34} />
                  <Box sx={{ flex: 1 }}>
                    <Skeleton variant="text" width="35%" height={22} />
                    <Skeleton variant="text" width="22%" height={16} />
                  </Box>
                  <Skeleton variant="rounded" width={70} height={24} />
                  <Skeleton variant="rounded" width={90} height={24} />
                  <Skeleton variant="rounded" width={110} height={30} />
                </Stack>
              ))}
            </Box>
          </Card>
        </>
      )}

      {variant === 'dashboard' && (
        <>
          <Box sx={{ mb: 3 }}>
            <Skeleton variant="text" width={240} height={34} />
            <Skeleton variant="text" width={340} height={20} />
          </Box>
          <Grid container spacing={2.5} sx={{ mb: 3 }}>
            {[0, 1, 2, 3].map((i) => (
              <Grid item xs={12} sm={6} md={3} key={i}>
                <Card variant="outlined" sx={{ borderRadius: 2 }}>
                  <CardContent>
                    <Skeleton variant="text" width="55%" height={18} />
                    <Skeleton variant="text" width="40%" height={38} />
                    <Skeleton variant="text" width="75%" height={16} />
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={7}>
              <Card variant="outlined" sx={{ borderRadius: 2 }}>
                <CardContent>
                  <Skeleton variant="text" width={180} height={26} sx={{ mb: 1.5 }} />
                  <Skeleton variant="rounded" width="100%" height={220} />
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={5}>
              <Card variant="outlined" sx={{ borderRadius: 2 }}>
                <CardContent>
                  <Skeleton variant="text" width={160} height={26} sx={{ mb: 1.5 }} />
                  <Skeleton variant="rounded" width="100%" height={220} />
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}

      {variant === 'detail' && (
        <>
          <Skeleton variant="rounded" width={150} height={30} sx={{ mb: 2 }} />
          <Card variant="outlined" sx={{ borderRadius: 2, mb: 3 }}>
            <CardContent>
              <Stack direction="row" spacing={2.5} alignItems="center">
                <Skeleton variant="circular" width={64} height={64} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="40%" height={32} />
                  <Skeleton variant="text" width="60%" height={20} />
                </Box>
                <Skeleton variant="rounded" width={120} height={36} />
              </Stack>
            </CardContent>
          </Card>
          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6}>
              <Card variant="outlined" sx={{ borderRadius: 2 }}>
                <CardContent>
                  <Skeleton variant="text" width={160} height={26} sx={{ mb: 1 }} />
                  <Skeleton variant="rounded" width="100%" height={180} />
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card variant="outlined" sx={{ borderRadius: 2 }}>
                <CardContent>
                  <Skeleton variant="text" width={160} height={26} sx={{ mb: 1 }} />
                  <Skeleton variant="rounded" width="100%" height={180} />
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}

      {variant === 'list' && (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
            <Box>
              <Skeleton variant="text" width={210} height={34} />
              <Skeleton variant="text" width={310} height={20} />
            </Box>
            <Skeleton variant="rounded" width={130} height={36} />
          </Stack>
          <Stack spacing={2}>
            {[0, 1, 2, 3].map((item) => (
              <Card variant="outlined" key={item} sx={{ borderRadius: 2 }}>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Box sx={{ flex: 1 }}>
                      <Skeleton variant="text" width="42%" height={26} />
                      <Skeleton variant="text" width="68%" height={18} />
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Skeleton variant="rounded" width={95} height={32} />
                      <Skeleton variant="rounded" width={95} height={32} />
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </>
      )}
    </Box>
  );
}

export default PageLoader;
