import React from 'react';
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography,
} from '@mui/material';
import { WarningAmber } from '@mui/icons-material';

/**
 * Reusable confirmation / warning dialog for high-impact or irreversible operations.
 */
function ConfirmActionDialog({
  open,
  title = 'Confirm Action',
  message,
  severity = 'warning',
  confirmLabel = 'Confirm',
  confirmColor = 'warning',
  loading = false,
  onConfirm,
  onClose,
}) {
  return (
    <Dialog open={Boolean(open)} onClose={() => !loading && onClose?.()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <WarningAmber color={severity === 'error' ? 'error' : 'warning'} fontSize="small" />
        <span>{title}</span>
      </DialogTitle>
      <DialogContent>
        <Alert severity={severity} sx={{ mb: 1.5 }}>
          Please review before proceeding.
        </Alert>
        <Typography variant="body2" color="text.secondary">
          {message}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={loading}>Cancel</Button>
        <Button
          variant="contained"
          color={confirmColor}
          disabled={loading}
          onClick={onConfirm}
        >
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ConfirmActionDialog;
