import React from 'react';
import { AssignmentInd } from '@mui/icons-material';
import { PortalLayout } from './ui';

const navItems = [
  { label: 'My Assignments', icon: <AssignmentInd fontSize="small" />, path: '/interviewer/assignments' },
];

function InterviewerLayout({ children }) {
  return (
    <PortalLayout portalLabel="Interviewer Portal" navItems={navItems} avatarFallback="I">
      {children}
    </PortalLayout>
  );
}

export default InterviewerLayout;
