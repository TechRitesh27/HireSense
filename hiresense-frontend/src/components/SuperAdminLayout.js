import React from 'react';
import { Business, Verified, AdminPanelSettings, Insights } from '@mui/icons-material';
import { PortalLayout } from './ui';

const navItems = [
  { label: 'Platform Dashboard', icon: <Insights fontSize="small" />, path: '/super-admin/dashboard' },
  { label: 'Verification reviews', icon: <Verified fontSize="small" />, path: '/super-admin/verification' },
  { label: 'Companies', icon: <Business fontSize="small" />, path: '/super-admin/companies' },
];

function SuperAdminLayout({ children }) {
  return (
    <PortalLayout
      portalLabel="Super Admin"
      navItems={navItems}
      brandIcon={<AdminPanelSettings sx={{ fontSize: 18 }} />}
      avatarFallback="S"
    >
      {children}
    </PortalLayout>
  );
}

export default SuperAdminLayout;
