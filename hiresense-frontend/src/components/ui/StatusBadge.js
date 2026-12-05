import React from 'react';
import { Box } from '@mui/material';

const VARIANT_STYLES = {
  success: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  warning: { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  error:   { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  info:    { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  neutral: { bg: '#f4f4f5', color: '#3f3f46', border: '#e4e4e7' },
};

/**
 * Reusable soft-tinted shadcn-style status badge.
 */
function StatusBadge({ label, variant = 'neutral' }) {
  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.neutral;
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        px: 1,
        py: 0.25,
        borderRadius: '6px',
        fontSize: '0.75rem',
        fontWeight: 500,
        lineHeight: 1.4,
        bgcolor: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </Box>
  );
}

export default StatusBadge;
