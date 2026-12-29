import VerifiedBadge from '../../components/ui/VerifiedBadge';
import { Alert, Box, Button, Card, Chip, Stack, Typography } from '@mui/material';
import { EventOutlined, Schedule } from '@mui/icons-material';
import { Link } from 'react-router-dom';

const dateLabel = value => new Date(value).toLocaleString(undefined, {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
});

export function nextStep(app, round, now = Date.now()) {
  if (app.status === 'REJECTED') return { title: 'Not selected', detail: 'This application has closed.', button: 'Find more jobs', to: '?tab=jobs' };
  if (app.status === 'SELECTED') return { title: 'Selected', detail: 'Check for an offer or a request for documents.', button: 'Check offers', to: '?tab=offers' };
  if (!round) return { title: 'Application received', detail: 'No action needed. Check here for updates from the hiring team.' };
  if (round.submittedAt || round.evaluated || round.aiInterviewStatus === 'COMPLETED') {
    return { title: 'Under review', detail: 'You have completed this step. The hiring team will decide what happens next.' };
  }
  const upcoming = round.scheduledAt && Date.parse(round.scheduledAt) > now;
  if (round.aiConducted || round.roundType === 'AI_INTERVIEW') {
    if (upcoming && round.aiInterviewStatus !== 'IN_PROGRESS') return { title: 'Upcoming', detail: 'Your AI interview will be available at the scheduled time.' };
    return { title: 'Ready for you', detail: 'Find a quiet place before you begin.',
      button: round.aiInterviewStatus === 'IN_PROGRESS' ? 'Resume AI interview' : 'Start AI interview',
      to: '/candidate/ai-interview/' + round.roundId };
  }
  if (round.durationMinutes) {
    if (round.windowEndAt ? Date.parse(round.windowEndAt) < now : round.windowStatus === 'CLOSED') {
      return { title: 'Test closed', detail: 'The test has ended. Contact the hiring team if you need help.' };
    }
    if (upcoming) return { title: 'Upcoming', detail: 'The test opens at the scheduled time.' };
    return { title: 'Ready for you', detail: round.windowEndAt ? 'Submit by ' + dateLabel(round.windowEndAt) : 'Allow ' + round.durationMinutes + ' minutes for this test.',
      button: 'Start test', to: '/candidate/assessments/' + round.roundId };
  }
  if (['CODING','ASSESSMENT'].includes(round.roundType)) return { title: 'Waiting for test', detail: 'The hiring team has not opened this test yet.' };
  if (round.deliveryMode === 'OFFLINE') return { title: 'In person', detail: round.venueAddress || 'The hiring team will share the address.' };
  if (/^https?:\/\//i.test(round.meetingLink || '')) return { title: 'Online interview', detail: 'Use the meeting link at the scheduled time.', button: 'Join meeting', href: round.meetingLink };
  return { title: 'Under review', detail: 'No action needed right now. Check here for updates.' };
}

function calendarFile(app, round) {
  const stamp = date => date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const escape = value => String(value).replace(/([,;\\])/g, '\\$1').replace(/[\r\n]+/g, ' ');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HireFlow//Interviews//EN', 'BEGIN:VEVENT',
    'UID:' + round.roundId + '@hireflow', 'DTSTAMP:' + stamp(new Date()),
    'DTSTART:' + stamp(new Date(round.scheduledAt)),
    'SUMMARY:' + escape(round.name + ' - ' + app.companyName),
    'LOCATION:' + escape(round.venueAddress || round.meetingLink || 'HireFlow')];
  if (round.windowEndAt) lines.push('DTEND:' + stamp(new Date(round.windowEndAt)));
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
}

export default function ApplicationCard({ app, now }) {
  const rounds = app.rounds || [];
  const current = rounds.find(r => r.roundId === app.currentRoundId) || rounds[0];
  const step = nextStep(app, current, now);
  const finished = ['REJECTED', 'SELECTED'].includes(app.status);
  const scheduled = current?.scheduledAt && !finished;
  return (
    <Card component="article" sx={{ p: { xs: 2, md: 3 }, overflowWrap: 'anywhere' }}>
      <Stack direction="row" alignItems="start" flexWrap="wrap" gap={1}>
        <Box sx={{ flex: '1 1 180px' }}>
          <Typography variant="body2">{app.companyName} <VerifiedBadge badge={app.companyBadge} /></Typography>
          <Typography variant="h6" component="h2" fontWeight={700}>{app.driveTitle}</Typography>
        </Box>
        <Chip label={step.title} color={app.status === 'SELECTED' ? 'success' : step.button && !finished ? 'primary' : 'default'} />
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} gap={2}
        sx={{ mt: 2, bgcolor: 'background.default', p: 2, borderRadius: 1.5 }}>
        <Box sx={{ flex: 1 }}>
          {current && !finished && <Typography fontWeight={600}>{current.name}</Typography>}
          {scheduled && <Stack direction="row" gap={1} mt={0.5} alignItems="center">
            <Schedule fontSize="small" /><Typography variant="body2">{dateLabel(current.scheduledAt)}</Typography>
          </Stack>}
          <Typography variant="body2" mt={0.5}>{step.detail}</Typography>
          {current?.instructions && !finished && <Typography variant="body2" mt={1} whiteSpace="pre-line">{current.instructions}</Typography>}
        </Box>
        <Stack gap={0.75}>
          {step.to && <Button component={Link} variant="contained" to={step.to}>{step.button}</Button>}
          {step.href && <Button variant="contained" href={step.href} target="_blank" rel="noopener noreferrer">{step.button}</Button>}
          {scheduled && Date.parse(current.scheduledAt) > now && (
            <Button startIcon={<EventOutlined />} href={calendarFile(app, current)} download="interview.ics" size="small">Add to calendar</Button>
          )}
        </Stack>
      </Stack>
      {app.decisionNotes && <Alert severity="info" sx={{ mt: 1.5 }}>{app.decisionNotes}</Alert>}
      <Box component="details" sx={{ mt: 2, fontSize: 14, color: 'text.secondary', '& summary': { cursor: 'pointer' } }}>
        <summary>Application history</summary>
        <Typography variant="body2" mt={1}>Applied on {new Date(app.appliedAt).toLocaleDateString()}</Typography>
        {[...rounds].reverse().map(r => (
          <Typography key={r.roundId} variant="body2" mt={0.75}>
            {r.name} / {r.submittedAt ? 'Submitted' : r.evaluated || r.aiInterviewStatus === 'COMPLETED' ? 'Completed' : r === current && !finished ? step.title : 'Previous step'}
            {r.scheduledAt && ' / ' + dateLabel(r.scheduledAt)}
          </Typography>
        ))}
      </Box>
    </Card>
  );
}
