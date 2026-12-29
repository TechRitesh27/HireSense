import React, { useMemo } from 'react';
import {
  WorkOutline, Verified,
  AccountBalanceWallet,
  Description,
  AdminPanelSettings,
  EmojiEvents,
} from '@mui/icons-material';
import { PortalLayout } from './ui';
import { useAuth } from '../context/AuthContext';

const ALL_NAV_ITEMS = [
  {
    section: 'Recruitment',
    label: 'Hiring Drives',
    icon: <WorkOutline fontSize="small" />,
    path: '/admin/hiring-drives',
    perms: ['DRIVES_VIEW', 'DRIVES_MANAGE', 'CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'RANKINGS_DECIDE'],
  },
  {
    section: 'Recruitment',
    label: 'Talent Pool',
    icon: <EmojiEvents fontSize="small" />,
    path: '/admin/talent-leaderboard',
    perms: ['CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'DRIVES_VIEW'],
  },
  {
    section: 'Recruitment',
    label: 'Offer Templates',
    icon: <Description fontSize="small" />,
    path: '/admin/documents',
    perms: ['DOCUMENTS_VIEW', 'DOCUMENTS_MANAGE', 'DOCUMENTS_SIGN'],
  },
  {
    section: 'Organization',
    label: 'Company verification',
    icon: <Verified fontSize="small" />,
    path: '/admin/verification',
    perms: ['TEAM_MANAGE'],
  },
  {
    section: 'Organization',
    label: 'Team & Roles',
    icon: <AdminPanelSettings fontSize="small" />,
    path: '/admin/team-roles',
    perms: ['TEAM_MANAGE'],
  },
  {
    section: 'Organization',
    label: 'Billing & Credits',
    icon: <AccountBalanceWallet fontSize="small" />,
    path: '/admin/billing',
    perms: ['BILLING_VIEW'],
  },
];

function AdminLayout({ children }) {
  const { hasAnyPermission } = useAuth();
  const navItems = useMemo(
    () => ALL_NAV_ITEMS.filter((item) => hasAnyPermission(item.perms)),
    [hasAnyPermission]
  );

  return (
    <PortalLayout portalLabel="Admin Portal" navItems={navItems} avatarFallback="A">
      {children}
    </PortalLayout>
  );
}

export default AdminLayout;
