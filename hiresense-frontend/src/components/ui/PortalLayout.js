import React, { useState } from 'react';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  useMediaQuery,
  useTheme,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Stack,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  Menu as MenuIcon,
  LogoutOutlined,
  PersonOutline,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getMyProfile, updateMyProfile } from '../../api/userApi';
import { tokens } from '../../theme/theme';

const DRAWER_WIDTH = 248;

/**
 * Unified shadcn/ui-inspired application shell shared across all HireFlow portals
 * (Super Admin, Company Admin, Interviewer).
 */
function PortalLayout({
  portalLabel,
  navItems,
  brandIcon = null,
  avatarFallback = 'U',
  children,
}) {
  const { user, logoutUser, updateUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [fullNameInput, setFullNameInput] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const openProfileDialog = async () => {
    setAnchorEl(null);
    setProfileOpen(true);
    setProfileError('');
    setProfileSuccess('');
    setCurrentPassword('');
    setNewPassword('');
    setFullNameInput(user?.fullName || '');
    setProfileLoading(true);
    try {
      const res = await getMyProfile();
      setProfileData(res.data);
      setFullNameInput(res.data?.fullName || '');
    } catch {
      setProfileData(user);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    if (!fullNameInput.trim()) {
      setProfileError('Full name is required.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setProfileError('New password must be at least 6 characters.');
      return;
    }
    setProfileSaving(true);
    try {
      const res = await updateMyProfile({
        fullName: fullNameInput.trim(),
        currentPassword: newPassword ? currentPassword : null,
        newPassword: newPassword || null,
      });
      setProfileData(res.data);
      updateUser(res.data);
      setCurrentPassword('');
      setNewPassword('');
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data || 'Failed to update profile.';
      setProfileError(typeof msg === 'string' ? msg : 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLogout = () => {
    setAnchorEl(null);
    logoutUser();
    navigate('/login');
  };

  const drawerContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: tokens.surface,
      }}
    >
      {/* Brand header */}
      <Box
        sx={{
          px: 2.5,
          py: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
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
            fontSize: '0.875rem',
            letterSpacing: '-0.03em',
            flexShrink: 0,
          }}
        >
          {brandIcon || 'HF'}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="subtitle1"
            sx={{ fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' }}
          >
            HireFlow
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: tokens.textSecondary, display: 'block', lineHeight: 1.2 }}
          >
            {portalLabel}
          </Typography>
        </Box>
      </Box>

      {/* Navigation */}
      <Box sx={{ px: 1.5, pt: 2, pb: 1 }}>
        <Typography
          variant="caption"
          sx={{
            px: 1.25,
            fontSize: '0.6875rem',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: tokens.textSecondary,
          }}
        >
          Workspace
        </Typography>
      </Box>

      <List sx={{ flex: 1, px: 1.5, pt: 0 }}>
        {navItems.map((item) => {
          const active = location.pathname.startsWith(item.path);
          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                selected={active}
                onClick={() => {
                  navigate(item.path);
                  setMobileOpen(false);
                }}
                sx={{
                  borderRadius: '8px',
                  py: 0.9,
                  px: 1.25,
                  color: active ? tokens.textPrimary : tokens.textSecondary,
                  bgcolor: active ? tokens.muted : 'transparent',
                  '& .MuiListItemIcon-root': {
                    color: active ? tokens.textPrimary : tokens.textSecondary,
                    minWidth: 32,
                  },
                  '& .MuiListItemText-primary': {
                    fontSize: '0.875rem',
                    fontWeight: active ? 600 : 500,
                  },
                  '&.Mui-selected': {
                    bgcolor: tokens.muted,
                    color: tokens.textPrimary,
                    '&:hover': {
                      bgcolor: '#e4e4e7',
                    },
                  },
                  '&:hover': {
                    bgcolor: tokens.muted,
                    color: tokens.textPrimary,
                  },
                }}
              >
                <ListItemIcon>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* Footer user pill */}
      <Box
        sx={{
          p: 1.5,
          borderTop: `1px solid ${tokens.border}`,
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
        }}
      >
        <Avatar
          sx={{
            width: 30,
            height: 30,
            bgcolor: tokens.muted,
            color: tokens.textPrimary,
            border: `1px solid ${tokens.border}`,
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
        >
          {user?.fullName?.[0]?.toUpperCase() || avatarFallback}
        </Avatar>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="body2"
            noWrap
            sx={{ fontWeight: 500, color: tokens.textPrimary, fontSize: '0.8125rem' }}
          >
            {user?.fullName || portalLabel}
          </Typography>
          <Typography
            variant="caption"
            noWrap
            sx={{ color: tokens.textSecondary, display: 'block', fontSize: '0.7rem' }}
          >
            {user?.email || ''}
          </Typography>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: tokens.bg }}>
      {!isMobile && (
        <Drawer
          variant="permanent"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              borderRight: `1px solid ${tokens.border}`,
              bgcolor: tokens.surface,
            },
          }}
        >
          {drawerContent}
        </Drawer>
      )}

      {isMobile && (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          sx={{
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              borderRight: `1px solid ${tokens.border}`,
            },
          }}
        >
          {drawerContent}
        </Drawer>
      )}

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          sx={{
            bgcolor: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(8px)',
            borderBottom: `1px solid ${tokens.border}`,
          }}
        >
          <Toolbar sx={{ minHeight: '56px !important', px: { xs: 2, sm: 3 } }}>
            {isMobile && (
              <IconButton edge="start" onClick={() => setMobileOpen(true)} sx={{ mr: 1 }}>
                <MenuIcon fontSize="small" />
              </IconButton>
            )}
            <Box sx={{ flex: 1 }} />
            <IconButton
              aria-label="logout"
              onClick={handleLogout}
              size="small"
              sx={{
                mr: 1,
                border: `1px solid ${tokens.border}`,
                borderRadius: '8px',
                p: 0.75,
                color: tokens.textSecondary,
                '&:hover': { bgcolor: tokens.muted, color: tokens.textPrimary },
              }}
            >
              <LogoutOutlined fontSize="small" />
            </IconButton>
            <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} size="small" sx={{ p: 0.25 }}>
              <Avatar
                sx={{
                  width: 32,
                  height: 32,
                  bgcolor: tokens.primary,
                  color: '#fafafa',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                }}
              >
                {user?.fullName?.[0]?.toUpperCase() || avatarFallback}
              </Avatar>
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              transformOrigin={{ horizontal: 'right', vertical: 'top' }}
              anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
              <MenuItem onClick={openProfileDialog}>
                <ListItemIcon>
                  <PersonOutline fontSize="small" />
                </ListItemIcon>
                <Typography variant="body2" sx={{ color: tokens.textPrimary }}>
                  My Profile ({user?.fullName || portalLabel})
                </Typography>
              </MenuItem>
              <Divider />
              <MenuItem onClick={handleLogout}>
                <ListItemIcon>
                  <LogoutOutlined fontSize="small" />
                </ListItemIcon>
                Logout
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            p: { xs: 2, sm: 3, md: 4 },
            maxWidth: 1360,
            width: '100%',
            mx: 'auto',
          }}
        >
          {children}
        </Box>
      </Box>

      {/* Account Profile View & Edit Dialog */}
      <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>My Profile</DialogTitle>
        <Box component="form" onSubmit={handleSaveProfile} noValidate>
          <DialogContent>
            {profileLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                <CircularProgress size={24} />
              </Box>
            ) : (
              <Stack spacing={2} sx={{ mt: 0.5 }}>
                {profileError && <Alert severity="error">{profileError}</Alert>}
                {profileSuccess && <Alert severity="success">{profileSuccess}</Alert>}

                <TextField
                  label="Full Name *"
                  size="small"
                  fullWidth
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                />
                <TextField
                  label="Email"
                  size="small"
                  fullWidth
                  disabled
                  value={profileData?.email || user?.email || ''}
                />
                <TextField
                  label="Role"
                  size="small"
                  fullWidth
                  disabled
                  value={(profileData?.role || user?.role || '').replace('_', ' ')}
                />
                {(profileData?.companyName || user?.companyName) && (
                  <TextField
                    label="Company"
                    size="small"
                    fullWidth
                    disabled
                    value={profileData?.companyName || user?.companyName}
                  />
                )}

                <Divider />
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  CHANGE PASSWORD (OPTIONAL)
                </Typography>
                <TextField
                  label="Current Password"
                  type="password"
                  size="small"
                  fullWidth
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
                <TextField
                  label="New Password (min 6 chars)"
                  type="password"
                  size="small"
                  fullWidth
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </Stack>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setProfileOpen(false)}>Close</Button>
            <Button type="submit" variant="contained" disabled={profileLoading || profileSaving}>
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}

export default PortalLayout;
