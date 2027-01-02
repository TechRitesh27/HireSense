import React, { useMemo } from 'react';
import { Box, Typography } from '@mui/material';
import { looksLikeHtml, sanitizeRichTextHtml } from '../../utils/richText';

function RichTextContent({ content, fallback = '', sx = {} }) {
  const isHtml = looksLikeHtml(content);
  const safeHtml = useMemo(
    () => (isHtml ? sanitizeRichTextHtml(content) : ''),
    [content, isHtml]
  );

  if (!content || !String(content).trim()) {
    return fallback ? (
      <Typography variant="body2" color="text.secondary" sx={sx}>
        {fallback}
      </Typography>
    ) : null;
  }

  if (!isHtml) {
    return (
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ whiteSpace: 'pre-line', lineHeight: 1.6, ...sx }}
      >
        {content}
      </Typography>
    );
  }

  return (
    <Box
      dangerouslySetInnerHTML={{ __html: safeHtml }}
      sx={{
        fontSize: '0.89rem',
        lineHeight: 1.65,
        color: 'text.secondary',
        overflowWrap: 'anywhere',
        '& p': { my: 0.6 },
        '& p:first-of-type': { mt: 0 },
        '& p:last-of-type': { mb: 0 },
        '& h1, & h2, & h3, & h4': {
          color: 'text.primary',
          fontWeight: 700,
          lineHeight: 1.3,
          mt: 1.25,
          mb: 0.5,
        },
        '& ul, & ol': { pl: 2.75, my: 0.75 },
        '& li': { mb: 0.35 },
        '& mark': { px: 0.35, borderRadius: 0.5, color: '#18181b' },
        '& blockquote': {
          borderLeft: '3px solid',
          borderColor: 'divider',
          pl: 1.5,
          ml: 0,
          my: 0.75,
        },
        ...sx,
      }}
    />
  );
}

export default RichTextContent;
