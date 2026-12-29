import { nextStep } from './ApplicationCard';

const now = Date.parse('2027-01-01T11:30:00Z');
const assessment = { roundId: '1', scheduledAt: '2027-01-01T17:00:00+05:30', durationMinutes: 15, windowEndAt: '2027-01-01T17:15:00+05:30' };

test('a test opens at the scheduled time, closes at the deadline and disappears after submission', () => {
  expect(nextStep({}, assessment, now - 1).button).toBeUndefined();
  expect(nextStep({}, assessment, now).to).toBe('/candidate/assessments/1');
  expect(nextStep({}, assessment, now + 16 * 60000).button).toBeUndefined();
  expect(nextStep({}, { ...assessment, submittedAt: '2027-01-01' }, now).title).toBe('Under review');
});

test('a finished application never prompts a candidate to take an old test', () => {
  expect(nextStep({ status: 'SELECTED' }, assessment, now).to).toBe('?tab=offers');
  expect(nextStep({ status: 'REJECTED' }, assessment, now).to).toBe('?tab=jobs');
});

test('a started interview can be resumed until completed', () => {
  const ai = { aiConducted: true, aiInterviewStatus: 'IN_PROGRESS', roundId: '2' };
  expect(nextStep({}, ai).button).toBe('Resume AI interview');
  expect(nextStep({}, { ...ai, aiInterviewStatus: 'COMPLETED' }).button).toBeUndefined();
});

test('meeting actions require a web address', () => {
  expect(nextStep({}, { meetingLink: 'javascript:alert(1)' }).href).toBeUndefined();
  expect(nextStep({}, { meetingLink: 'https://example.test' }).href).toBe('https://example.test');
});
