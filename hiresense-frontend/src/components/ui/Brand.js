import { Link } from 'react-router-dom';
import { Box } from '@mui/material';

export function Mark() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
      <path d="M2 10 10 5v12l8-5v9L10 26v5l-8 4zM34 26l-8 5V19l-8 5v-9l8-5V5l8-4z"/>
    </svg>
  );
}

export default function Brand() {
  return (
    <Box component={Link} to="/" aria-label="HireFlow home" sx={{
      display: 'inline-flex', alignItems: 'center', gap: 1, color: 'text.primary',
      fontSize: 25, fontWeight: 700, letterSpacing: '-.05em', textDecoration: 'none',
      '& svg': { color: 'primary.main' },
    }}>
      <Mark /> HireFlow
    </Box>
  );
}
