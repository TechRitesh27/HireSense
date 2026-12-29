import { friendlyError } from './friendlyError';

test('shows helpful instructions for connection problems', () => {
  expect(friendlyError({ code: 'ERR_NETWORK' })).toMatch(/internet/);
  expect(friendlyError({ code: 'ECONNABORTED' })).toMatch(/too long/);
});

test('keeps validation advice while hiding internal and malformed errors', () => {
  const message = (status, data) => friendlyError({ response: { status, data } }, 'Try again');
  expect(message(400, { message: 'Enter a name.' })).toBe('Enter a name.');
  expect(message(400, { message: 'JDBC exception in query' })).toBe('Try again');
  expect(message(400, { message: {} })).toBe('Try again');
  expect(message(500, 'sensitive text')).not.toContain('sensitive');
});
