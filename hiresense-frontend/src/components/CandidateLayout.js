import React from 'react';
import { AssignmentTurnedIn } from '@mui/icons-material';
import { PortalLayout } from './ui';

const navItems = [
  { label: 'Candidate Portal', icon: <AssignmentTurnedIn fontSize="small" />, path: '/candidate/dashboard' },
];

function CandidateLayout({ children }) {
  return (
    <PortalLayout homePath="/candidate/dashboard" portalLabel="Candidate Portal" navItems={navItems} avatarFallback="C">
      {children}
    </PortalLayout>
  );
}

export default CandidateLayout;
