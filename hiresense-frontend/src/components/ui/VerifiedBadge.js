import React, { useState } from 'react';
import { Chip, Dialog, DialogTitle, DialogContent, DialogActions, Button, Stack, Typography } from '@mui/material';
import { Verified } from '@mui/icons-material';

const methods = {
  DNS: 'Business registration, representative authority and website domain checked by a platform reviewer.',
  OFFICIAL_CONTACT: 'Business registration and representative authority checked through an independent business contact.',
  LIVE_ID: 'A platform reviewer matched the account name and face to a current photo ID in a live check.',
};
export const dateLabel = value => new Date(value).toLocaleDateString(undefined, {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
});

export default function VerifiedBadge({ badge }) {
  const [open, setOpen] = useState(false);
  if (!badge || !methods[badge.method] || !(Date.parse(badge.expiresAt) > Date.now())) return null;
  const identity = badge.method === 'LIVE_ID';
  const label = identity ? 'Identity verified' : 'Verified company';
  return <>
    <Chip size="small" label={label} icon={<Verified />} onClick={() => setOpen(true)}
      sx={{ ml: 0.5, my: 0.25, bgcolor: '#e7f4ff', color: '#095995', fontWeight: 700, textTransform: 'none',
        letterSpacing: 'normal', '& .MuiChip-icon': { color: '#1075bc' } }} />
    <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
      <DialogTitle>{label}</DialogTitle>
      <DialogContent><Stack spacing={1.5}>
        <Typography>{methods[badge.method]}</Typography>
        <Typography variant="body2">Checked {dateLabel(badge.checkedAt)}. Expires {dateLabel(badge.expiresAt)} (UTC).</Typography>
        <Typography variant="body2" color="text.secondary">{identity
          ? 'Education, work history and skills require separate checks.'
          : 'Review each job and offer independently.'}</Typography>
      </Stack></DialogContent>
      <DialogActions><Button onClick={() => setOpen(false)}>Close</Button></DialogActions>
    </Dialog>
  </>;
}
