import React from 'react';
import { Box, Typography } from '@mui/material';
import { tokens } from '../../theme/theme';

/**
 * Reusable empty state container with dashed border and optional CTA.
 */
function EmptyState({ icon = null, title, description, action = null }) {
  return (
    <Box
      sx={{
        py: 6,
        px: 3,
        textAlign: 'center',
        border: `1px dashed ${tokens.borderHover}`,
        borderRadius: '12px',
        bgcolor: tokens.surface,
      }}
    >
      {icon && (
        <Box
          sx={{
            display: 'inline-flex',
            p: 1.25,
            borderRadius: '10px',
            bgcolor: tokens.muted,
            color: tokens.textSecondary,
            mb: 1.5,
          }}
        >
          {icon}
        </Box>
      )}
      <Typography variant="subtitle1" sx={{ fontWeight: 600, color: tokens.textPrimary }}>
        {title}
      </Typography>
      {description && (
        <Typography
          variant="body2"
          sx={{ color: tokens.textSecondary, mt: 0.5, maxWidth: 420, mx: 'auto' }}
        >
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2.5 }}>{action}</Box>}
    </Box>
  );
}

export default EmptyState;
