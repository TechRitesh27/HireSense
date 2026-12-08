export const WORKFLOW_STEPS = [
  {
    key: 'IMPORTED',
    label: 'Applied / New',
    candidateLabel: 'Application Received',
    description: 'Candidate applied or was added and is ready for screening or Round 1.',
  },
  {
    key: 'ASSIGNED',
    label: 'Assigned',
    candidateLabel: 'Interview Scheduled',
    description: 'Interviewers have been assigned to the candidate.',
  },
  {
    key: 'INTERVIEW_IN_PROGRESS',
    label: 'In Progress',
    candidateLabel: 'Interview Ongoing',
    description: 'The interviewer has started the interview session.',
  },
  {
    key: 'INTERVIEW_COMPLETED',
    label: 'Evaluated',
    candidateLabel: 'Under Review',
    description: 'Round completed and scored; ready for shortlisting or final decision.',
  },
  {
    key: 'SELECTED',
    label: 'Selected',
    candidateLabel: 'Selected',
    description: 'The candidate has been selected after evaluation.',
  },
  {
    key: 'REJECTED',
    label: 'Rejected',
    candidateLabel: 'Not Shortlisted',
    description: 'The candidate was not shortlisted after evaluation.',
  },
];

export function getCandidateWorkflowStage(status) {
  const normalized = (status || 'IMPORTED').toUpperCase();

  switch (normalized) {
    case 'ASSIGNED':
      return WORKFLOW_STEPS[1];
    case 'INTERVIEW_IN_PROGRESS':
      return WORKFLOW_STEPS[2];
    case 'INTERVIEW_COMPLETED':
      return WORKFLOW_STEPS[3];
    case 'SELECTED':
      return WORKFLOW_STEPS[4];
    case 'REJECTED':
      return WORKFLOW_STEPS[5];
    case 'IMPORTED':
    default:
      return WORKFLOW_STEPS[0];
  }
}

export function getCandidateWorkflowLabel(status, perspective = 'ADMIN') {
  const stage = getCandidateWorkflowStage(status);
  return perspective === 'CANDIDATE' ? stage.candidateLabel : stage.label;
}

export function getCandidateWorkflowHint(status) {
  return getCandidateWorkflowStage(status).description;
}

export function getCandidateWorkflowColor(status) {
  const normalized = (status || 'IMPORTED').toUpperCase();

  switch (normalized) {
    case 'ASSIGNED':
      return 'primary';
    case 'INTERVIEW_IN_PROGRESS':
      return 'warning';
    case 'INTERVIEW_COMPLETED':
      return 'info';
    case 'SELECTED':
      return 'success';
    case 'REJECTED':
      return 'error';
    case 'IMPORTED':
    default:
      return 'default';
  }
}
