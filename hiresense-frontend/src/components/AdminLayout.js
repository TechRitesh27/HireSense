import React from 'react';
import { WorkOutline, PeopleAlt } from '@mui/icons-material';
import { PortalLayout } from './ui';

const navItems = [
  { label: 'Hiring Drives', icon: <WorkOutline fontSize="small" />, path: '/admin/hiring-drives' },
  { label: 'Interviewers', icon: <PeopleAlt fontSize="small" />, path: '/admin/interviewers' },
];

function AdminLayout({ children }) {
  return (
    <PortalLayout portalLabel="Admin Portal" navItems={navItems} avatarFallback="A">
      {children}
    </PortalLayout>
  );
}

export default AdminLayout;
