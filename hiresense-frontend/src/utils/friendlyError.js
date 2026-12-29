export function friendlyError(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') return 'This took too long. Check your connection and try again.';
  if (error?.code === 'ERR_NETWORK') return 'We could not connect. Check your internet connection and try again.';
  const status = error?.response?.status;
  if (status === 401) return 'Please sign in again to continue.';
  if (status === 403) return 'You do not have access to this information.';
  if (status === 413) return 'This file is too large. Choose a smaller file.';
  if (status === 429) return 'Please wait a moment before trying again.';
  if (status >= 500) return 'The service is temporarily unavailable. Please try again in a few minutes.';
  const data = error?.response?.data;
  const message = typeof data === 'string' ? data : data?.message;
  if (typeof message !== 'string' || message.length > 220 || !message.trim() ||
      /exception|SQL|JDBC|stack trace|<html|<!doctype|localhost|java\.|https?:\/\/|could not execute|\{.*\}/i.test(message)) {
    return fallback;
  }
  return message;
}
