import React, { useEffect, useState, useMemo } from 'react';
import {
  Box,
  Container,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  CardActions,
  Stack,
  Chip,
  TextField,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import {
  AutoAwesome,
  Insights,
  Code,
  VerifiedUser,
  MailOutline,
  AccountTree,
  ArrowForward,
  Search,
  LocationOn,
  WorkOutline,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { getPublishedDrives } from '../api/publicApi';
import { tokens } from '../theme/theme';

const FEATURES = [
  {
    icon: <AutoAwesome fontSize="small" />,
    title: 'JD-Driven AI Interviews',
    desc: 'Generate structured questions weighted 70% toward your Job Description and 30% toward verifying candidate resume claims.',
  },
  {
    icon: <Insights fontSize="small" />,
    title: 'ATS Match & Operations',
    desc: 'Score applicants against required skills, spot bottlenecks, and balance interviewer workload in real time.',
  },
  {
    icon: <AccountTree fontSize="small" />,
    title: 'Round-by-Round Funnel',
    desc: 'Run Technical, HR, GD, and Assessment rounds. Shortlist top performers from Round 1 straight into Round 2.',
  },
  {
    icon: <Code fontSize="small" />,
    title: 'Built-in MCQ & Code Studio',
    desc: 'Conduct auto-graded MCQ tests and live coding challenges directly inside the HireFlow Candidate Portal.',
  },
  {
    icon: <MailOutline fontSize="small" />,
    title: 'Queued SMTP Notifications',
    desc: 'Transactional email queue with automatic retries for candidate shortlisting, selections, rejections, and OTPs.',
  },
  {
    icon: <VerifiedUser fontSize="small" />,
    title: 'Domain & Credit Governance',
    desc: 'Corporate email domain onboarding, OTP verification, subscription packs, and full invoice/credit ledgers.',
  },
];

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

function LandingPage() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const loadPosts = async () => {
      try {
        const res = await getPublishedDrives();
        setPosts(res.data || []);
      } catch {
        setPosts([]);
      } finally {
        setLoadingPosts(false);
      }
    };
    loadPosts();
  }, []);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        (p.postTitle || p.title || '').toLowerCase().includes(q) ||
        (p.companyName || '').toLowerCase().includes(q) ||
        (p.requiredSkills || '').toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q)
    );
  }, [posts, search]);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: tokens.bg, color: tokens.textPrimary }}>
      {/* Top Navbar */}
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          bgcolor: 'rgba(255, 255, 255, 0.85)',
          backdropFilter: 'blur(10px)',
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
        <Container maxWidth="lg">
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Box
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: '8px',
                  bgcolor: tokens.primary,
                  color: '#fafafa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                }}
              >
                HF
              </Box>
              <Typography variant="h6" fontWeight={700} letterSpacing="-0.025em">
                HireFlow
              </Typography>
            </Box>

            <Stack direction="row" spacing={1.5} alignItems="center">
              <Button variant="text" href="#careers-board">
                Open Jobs
              </Button>
              <Button variant="text" onClick={() => navigate('/login')}>
                Sign In
              </Button>
              <Button variant="contained" onClick={() => navigate('/register')}>
                Get Started
              </Button>
            </Stack>
          </Box>
        </Container>
      </Box>

      {/* Hero Section */}
      <Container maxWidth="md" sx={{ pt: { xs: 8, md: 11 }, pb: { xs: 6, md: 8 }, textAlign: 'center' }}>
        <Chip
          label="Interview Operations & Evidence-Based Technical Hiring"
          size="small"
          variant="outlined"
          sx={{ mb: 3, bgcolor: tokens.surface, fontWeight: 500 }}
        />
        <Typography
          variant="h2"
          sx={{
            fontWeight: 800,
            letterSpacing: '-0.035em',
            fontSize: { xs: '2.25rem', sm: '3.25rem', md: '3.75rem' },
            lineHeight: 1.1,
            mb: 2.5,
          }}
        >
          Turn chaotic technical drives into structured hiring intelligence.
        </Typography>
        <Typography
          variant="body1"
          sx={{
            color: tokens.textSecondary,
            fontSize: { xs: '1rem', sm: '1.125rem' },
            maxWidth: 640,
            mx: 'auto',
            mb: 4,
            lineHeight: 1.6,
          }}
        >
          HireFlow unifies batch candidate intake, JD-aligned AI interview assistance, MCQ &amp; coding assessments,
          interviewer workload tracking, and skill-wise evaluation scorecards in one workspace.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="center">
          <Button
            variant="contained"
            size="large"
            endIcon={<ArrowForward />}
            onClick={() => navigate('/register')}
            sx={{ px: 3.5, py: 1.4 }}
          >
            Start Free (3 Drive Credits)
          </Button>
          <Button
            variant="outlined"
            size="large"
            href="#careers-board"
            sx={{ px: 3.5, py: 1.4 }}
          >
            Browse Hiring Posts ({posts.length})
          </Button>
        </Stack>
      </Container>

      {/* Live Public Hiring Posts Board */}
      <Box id="careers-board" sx={{ py: 7, bgcolor: tokens.surface, borderTop: `1px solid ${tokens.border}`, borderBottom: `1px solid ${tokens.border}` }}>
        <Container maxWidth="lg">
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 2, mb: 4 }}>
            <Box>
              <Typography variant="h4" fontWeight={700} gutterBottom>
                Live Hiring Drives &amp; Opportunities
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Verified companies actively hiring on HireFlow. Verify your email via 6-digit OTP to apply directly.
              </Typography>
            </Box>
            <TextField
              size="small"
              placeholder="Search role, company, or skill..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ width: { xs: '100%', sm: 280 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
          </Box>

          {loadingPosts ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}><CircularProgress /></Box>
          ) : filteredPosts.length === 0 ? (
            <Box sx={{ py: 6, textAlign: 'center', border: `1px dashed ${tokens.borderHover}`, borderRadius: 3 }}>
              <WorkOutline sx={{ fontSize: 36, color: tokens.textSecondary, mb: 1 }} />
              <Typography variant="subtitle1" fontWeight={600}>
                {posts.length === 0 ? 'No public hiring posts yet' : 'No matching hiring posts found'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Companies can publish their hiring drives to appear here automatically.
              </Typography>
            </Box>
          ) : (
            <Grid container spacing={2.5}>
              {filteredPosts.map((post) => (
                <Grid item xs={12} sm={6} md={4} key={post.hiringDriveId}>
                  <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <CardContent sx={{ flex: 1, p: 2.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography variant="caption" fontWeight={600} color="text.secondary">
                          {post.companyName}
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
                        {post.postSummary || post.description || post.jobDescription || 'Apply now to join our hiring process.'}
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
        </Container>
      </Box>

      {/* Features Grid */}
      <Container maxWidth="lg" sx={{ py: 7 }}>
        <Box sx={{ textAlign: 'center', mb: 5 }}>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            Built for modern engineering hiring teams
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Everything needed to coordinate panels, evaluate fairly, and keep candidates informed.
          </Typography>
        </Box>
        <Grid container spacing={2.5}>
          {FEATURES.map((f) => (
            <Grid item xs={12} sm={6} md={4} key={f.title}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '8px',
                      bgcolor: tokens.muted,
                      color: tokens.textPrimary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      mb: 2,
                    }}
                  >
                    {f.icon}
                  </Box>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    {f.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                    {f.desc}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Pricing Section */}
      <Container maxWidth="lg" sx={{ py: 7 }}>
        <Box sx={{ textAlign: 'center', mb: 5 }}>
          <Typography variant="h4" fontWeight={700} gutterBottom>
            Simple credit-based pricing
          </Typography>
          <Typography variant="body2" color="text.secondary">
            1 Credit = 1 Hiring Drive. New organizations start with 3 free trial credits.
          </Typography>
        </Box>
        <Grid container spacing={3} justifyContent="center">
          {PACKS.map((p) => (
            <Grid item xs={12} sm={4} key={p.name}>
              <Card
                sx={{
                  height: '100%',
                  borderColor: p.featured ? tokens.primary : tokens.border,
                  borderWidth: p.featured ? '2px' : '1px',
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="subtitle1" fontWeight={700}>{p.name}</Typography>
                    <Chip label={p.credits} size="small" variant="outlined" />
                  </Box>
                  <Typography variant="h4" fontWeight={800} sx={{ my: 1.5 }}>
                    {p.price}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    {p.desc}
                  </Typography>
                  <Button
                    fullWidth
                    variant={p.featured ? 'contained' : 'outlined'}
                    onClick={() => navigate('/register')}
                  >
                    Get Started
                  </Button>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Footer */}
      <Box sx={{ borderTop: `1px solid ${tokens.border}`, py: 4, bgcolor: tokens.surface }}>
        <Container maxWidth="lg">
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              © {new Date().getFullYear()} HireFlow — Interview Operations &amp; Evaluation Platform
            </Typography>
            <Stack direction="row" spacing={2}>
              <Button size="small" variant="text" onClick={() => navigate('/login')}>Sign In</Button>
              <Button size="small" variant="text" onClick={() => navigate('/register')}>Register</Button>
              <Button size="small" variant="text" onClick={() => navigate('/activate-account')}>Activate OTP</Button>
            </Stack>
          </Box>
        </Container>
      </Box>
    </Box>
  );
}

export default LandingPage;
