import React, { useMemo } from 'react';
import { WorkOutline, AccountBalanceWallet, Description, AdminPanelSettings, EmojiEvents } from '@mui/icons-material';
import { PortalLayout } from './ui';
import { useAuth } from '../context/AuthContext';

const ALL_NAV_ITEMS = [
  {
    label: 'Hiring Drives',
    icon: <WorkOutline fontSize="small" />,
    path: '/admin/hiring-drives',
    perms: ['DRIVES_VIEW', 'DRIVES_MANAGE', 'CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'RANKINGS_DECIDE'],
  },
  {
    label: 'Global Talent',
    icon: <EmojiEvents fontSize="small" />,
    path: '/admin/talent-leaderboard',
    perms: ['CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'DRIVES_VIEW'],
  },
  {
    label: 'Document Studio',
    icon: <Description fontSize="small" />,
    path: '/admin/documents',
    perms: ['DOCUMENTS_VIEW', 'DOCUMENTS_MANAGE', 'DOCUMENTS_SIGN'],
  },
  {
    label: 'Team & Access',
    icon: <AdminPanelSettings fontSize="small" />,
    path: '/admin/team-roles',
    perms: ['TEAM_MANAGE', 'DRIVES_VIEW'],
  },
  {
    label: 'Billing & Analytics',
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
