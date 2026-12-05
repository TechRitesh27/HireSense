import React from 'react';
import { Box, Typography } from '@mui/material';
import { tokens } from '../../theme/theme';

/**
 * Reusable shadcn-style page header with title, optional subtitle, and action slot.
 */
function PageHeader({ title, subtitle, actions = null, backAction = null }) {
  return (
    <Box sx={{ mb: 3 }}>
      {backAction && <Box sx={{ mb: 1.5 }}>{backAction}</Box>}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'flex-start', sm: 'center' },
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography
            variant="h5"
            sx={{ fontWeight: 700, letterSpacing: '-0.025em', color: tokens.textPrimary }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="body2" sx={{ color: tokens.textSecondary, mt: 0.5 }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {actions}
          </Box>
        )}
      </Box>
    </Box>
  );
}

export default PageHeader;
