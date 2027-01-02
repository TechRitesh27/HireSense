import VerifiedBadge from '../components/ui/VerifiedBadge';
import { tokens } from '../theme/theme';
import React, { useState } from 'react';
import {
  Box, Container, Typography, Button, Grid, Card, CardContent, CardActions, Stack,
  Chip, TextField, InputAdornment, CircularProgress, IconButton, Menu, MenuItem,
} from '@mui/material';
import {
  AutoAwesome, Insights, Code, AccountTree, ArrowForward, Search, LocationOn,
  WorkOutline, Menu as MenuIcon, Close, Refresh, CloudOffOutlined,
} from '@mui/icons-material';
import { Link, useNavigate } from 'react-router-dom';
import useDirectory from '../utils/useDirectory';
import { DataPagination } from '../components/ui';
import { stripHtmlToText } from '../utils/richText';
import Brand from '../components/ui/Brand';
import landscape from './landscape.svg';

const sections = [
  ['careers-board', 'Find jobs'],
  ['features', 'Features'],
  ['pricing', 'Pricing'],
];

const features = [
  [Insights, 'Review applications', 'Compare skills and experience against the job requirements.'],
  [AutoAwesome, 'Prepare interviews', 'Generate interview questions from the role and each applicant\'s resume.'],
  [Code, 'Test skills', 'Run coding challenges and multiple-choice tests in the candidate portal.'],
  [AccountTree, 'Track decisions', 'Compare scores, shortlist candidates and send updates after each round.'],
];

function Navigation() {
  const [menu, setMenu] = useState(null);
  return (
    <Box component="header" sx={{ bgcolor: 'white', position: 'sticky', top: 0, zIndex: 10, borderBottom: 1, borderColor: 'divider' }}>
      <Container component="nav" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: { xs: 64, md: 78 } }}>
        <Brand />
        <Stack direction="row" spacing={2} sx={{ display: { xs: 'none', md: 'flex' } }}>
          {sections.map(([id, title]) => <Button key={id} href={'#' + id}>{title}</Button>)}
        </Stack>
        <Stack direction="row" alignItems="center" spacing={{ xs: 0, sm: 1.5 }}>
          <Button component={Link} to="/login">Sign in</Button>
          <Button component={Link} to="/register" variant="contained" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Get started</Button>
          <IconButton aria-label="Navigation" aria-expanded={!!menu} onClick={e => setMenu(e.currentTarget)} sx={{ display: { md: 'none' } }}>
            <MenuIcon />
          </IconButton>
          <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
            {sections.map(([id, title]) => (
              <MenuItem key={id} component="a" href={'#' + id} onClick={() => setMenu(null)}>{title}</MenuItem>
            ))}
            <MenuItem component={Link} to="/register">Get started</MenuItem>
          </Menu>
        </Stack>
      </Container>
    </Box>
  );
}

function Hero() {
  return (
    <Box sx={{
      background: 'linear-gradient(106deg, #f6faff 6%, #eaf5ff 50%, #cee8ff)',
      position: 'relative', overflow: 'hidden',
    }}>
      <Box component="img" alt="" src={landscape} sx={{
        position: 'absolute', bottom: 0, right: 0,
        width: { xs: '173%', sm: '126%', md: '100%' },
        height: { xs: '60vw', sm: '43.75vw', md: '100%' }, pointerEvents: 'none',
      }} />
      <Container sx={{ position: 'relative', pt: { xs: 5, md: 9 }, pb: { xs: '53vw', sm: '34vw', md: 10 } }}>
        <Typography component="h1" sx={{
          fontSize: { xs: 'clamp(36px, 10vw, 56px)', md: 'clamp(50px, 5vw, 76px)' },
          lineHeight: 1.08, fontWeight: 700, letterSpacing: '-.06em',
        }}>
          Smarter hiring.<br /><Box component="span" color="primary.main">Simpler process.</Box>
        </Typography>
        <Typography sx={{ maxWidth: { xs: 490, md: '46%' }, fontSize: { xs: 16, md: 19 }, lineHeight: 1.6, color: '#455977', mt: 2.5 }}>
          Post jobs, review candidates and run interviews in one place. Looking for your next role? Explore open jobs below.
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1.5} mt={3.5} sx={{ '& a': { px: { xs: 1.5, sm: 2.25 } } }}>
          <Button variant="contained" size="large" component={Link} to="/register" endIcon={<ArrowForward />}>Start hiring</Button>
          <Button variant="outlined" size="large" href="#careers-board" startIcon={<WorkOutline />}>Find jobs</Button>
        </Stack>
      </Container>
    </Box>
  );
}

const PACKS = [
  {
    name: 'Starter Pack',
    credits: '5 Drive Credits',
    price: '₹2,499',
    desc: 'Ideal for small IT teams running up to 5 technical hiring drives.',
    featured: false,
  },
  {
    name: 'Growth Pack',
    credits: '20 Drive Credits',
    price: '₹7,999',
    desc: 'Designed for recurring campus & lateral drives with full analytics.',
    featured: true,
  },
  {
    name: 'Enterprise Pack',
    credits: '100 Drive Credits',
    price: '₹29,999',
    desc: 'High-volume recruitment pack with multi-panel coordination.',
    featured: false,
  },
];

function JobBoard() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { items: filteredPosts, loading: loadingPosts, error: failed, reload, pagination } =
    useDirectory('/public/jobs', { q: search.trim() }, 12);

  return (
    <Container component="section" id="careers-board" sx={{ py: { xs: 5, md: 7 } }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} mb={3}>
        <Typography variant="h4" component="h2">Open positions</Typography>
        <TextField
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Job, company, skill or location"
          inputProps={{ 'aria-label': 'Search open positions', maxLength: 120 }}
          sx={{ width: { md: 420 }, '& input': { py: 1.5 } }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search /></InputAdornment>,
            endAdornment: search && <IconButton aria-label="Clear search" size="small" onClick={() => setSearch('')}><Close fontSize="small" /></IconButton>,
          }}
        />
      </Stack>
      {loadingPosts ? (
        <Box textAlign="center" py={6}><CircularProgress aria-label="Loading jobs" /></Box>
      ) : !filteredPosts.length ? (
        <Stack role="status" alignItems="center" textAlign="center" sx={{ p: 4, bgcolor: 'background.default', border: 1, borderColor: 'divider', borderRadius: 2 }}>
          <Box sx={{ display: 'grid', placeItems: 'center', bgcolor: '#e5efff', color: 'primary.main', width: 52, height: 52, borderRadius: '50%', mb: 1.5 }}>
            {failed ? <CloudOffOutlined /> : search.trim() ? <Search /> : <WorkOutline />}
          </Box>
          <Typography variant="h6" fontSize={18}>
            {failed ? 'We could not load open positions' : search.trim() ? 'No matching jobs' : 'No open positions right now'}
          </Typography>
          {failed ? (
            <Button startIcon={<Refresh />} onClick={reload}>Try again</Button>
          ) : search.trim() ? (
            <Button onClick={() => setSearch('')}>Show all jobs</Button>
          ) : <Typography variant="body2">Check back soon for new opportunities.</Typography>}
        </Stack>
      ) : (
        <Grid container spacing={2.5}>
          {filteredPosts.map((post) => (
            <Grid item xs={12} sm={6} md={4} key={post.hiringDriveId}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ flex: 1, p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="caption" fontWeight={600} color="text.secondary">
                      {post.companyName} <VerifiedBadge badge={post.companyBadge} />
                    </Typography>
                    {post.employmentType && (
                      <Chip label={post.employmentType} size="small" variant="outlined" />
                    )}
                  </Box>
                  <Typography variant="h6" fontWeight={700} gutterBottom sx={{ fontSize: '1.05rem' }}>
                    {post.postTitle || post.title}
                  </Typography>
                  {(post.location || post.experienceRange || post.salaryRange) && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1.25, color: tokens.textSecondary }}>
                      {post.location && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4 }}>
                          <LocationOn sx={{ fontSize: 15 }} />
                          <Typography variant="caption">{post.location}</Typography>
                        </Box>
                      )}
                      {post.experienceRange && (
                        <Chip label={`Exp: ${post.experienceRange}`} size="small" variant="outlined" />
                      )}
                      {post.salaryRange && (
                        <Chip label={post.salaryRange} size="small" variant="outlined" color="success" />
                      )}
                    </Box>
                  )}
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mb: 2,
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {stripHtmlToText(post.postSummary || post.description || post.jobDescription) || 'Apply now to join our hiring process.'}
                  </Typography>
                  {post.requiredSkills && (
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                      {post.requiredSkills.split(',').slice(0, 4).map((s) => (
                        <Chip key={s.trim()} label={s.trim()} size="small" sx={{ bgcolor: tokens.muted }} />
                      ))}
                    </Box>
                  )}
                </CardContent>
                <CardActions sx={{ px: 2.5, pb: 2.5 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    endIcon={<ArrowForward fontSize="small" />}
                    onClick={() => navigate(`/apply/${post.publicSlug}`)}
                  >
                    Apply Now
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
      <DataPagination {...pagination} />
    </Container>
  );
}

export default function LandingPage() {
  return (
    <Box sx={{ bgcolor: 'white', '& section': { scrollMarginTop: 78 }, overflowWrap: 'anywhere' }}>
      <Navigation />
      <main>
        <Hero />
        <JobBoard />
        <Box component="section" id="features" sx={{ bgcolor: 'background.default', py: 7 }}>
          <Container>
            <Typography variant="h4" component="h2" mb={4}>Tools for hiring teams</Typography>
            <Grid container spacing={4}>
              {features.map(([Icon, title, description]) => (
                <Grid item xs={12} sm={6} md={3} key={title}>
                  <Icon color="primary" fontSize="large" />
                  <Typography variant="h6" component="h3" my={1}>{title}</Typography>
                  <Typography color="text.secondary">{description}</Typography>
                </Grid>
              ))}
            </Grid>
          </Container>
        </Box>
        <Container component="section" id="pricing" sx={{ py: 7 }}>
          <Typography variant="h4" component="h2" mb={4}>Hiring plans</Typography>
          <Grid container spacing={3}>
            {PACKS.map(pack => (
              <Grid item xs={12} md={4} key={pack.name}>
                <Card sx={{ p: 3, height: '100%', borderColor: pack.featured ? 'primary.main' : 'divider' }}>
                  <Typography variant="h6" component="h3">{pack.name}</Typography>
                  <Typography variant="h4" component="p" mt={2}>{pack.price}</Typography>
                  <Typography color="primary" mb={2}>{pack.credits}</Typography>
                  <Typography variant="body2">{pack.desc}</Typography>
                </Card>
              </Grid>
            ))}
          </Grid>
          <Button component={Link} to="/register" variant="contained" size="large" sx={{ mt: 3 }}>Create a company account</Button>
        </Container>
      </main>
      <Container component="footer" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, py: 3, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="body2" mr="auto">&copy; {new Date().getFullYear()} HireFlow</Typography>
        <Button component={Link} to="/activate-account">Activate account</Button>
        <Button component={Link} to="/login">Sign in</Button>
      </Container>
    </Box>
  );
}
