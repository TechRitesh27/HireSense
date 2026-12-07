import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Snackbar, Alert } from '@mui/material';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState({
    open: false,
    message: '',
    severity: 'info',
  });

  const showToast = useCallback((message, severity = 'info') => {
    if (!message) return;
    const text = typeof message === 'string'
      ? message
      : message?.message || JSON.stringify(message);
    setToast({ open: true, message: text, severity });
  }, []);

  const showSuccess = useCallback((msg) => showToast(msg, 'success'), [showToast]);
  const showError = useCallback((msg) => showToast(msg, 'error'), [showToast]);
  const showInfo = useCallback((msg) => showToast(msg, 'info'), [showToast]);
  const showWarning = useCallback((msg) => showToast(msg, 'warning'), [showToast]);

  const handleClose = (_, reason) => {
    if (reason === 'clickaway') return;
    setToast((prev) => ({ ...prev, open: false }));
  };

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, showInfo, showWarning }}>
      {children}
      <Snackbar
        open={toast.open}
        autoHideDuration={4500}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ mt: 1 }}
      >
        <Alert
          onClose={handleClose}
          severity={toast.severity}
          variant="filled"
          elevation={6}
          sx={{ width: '100%', maxWidth: 460, fontWeight: 500, borderRadius: 2 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/**
 * Bridges local page `error` / `success` state into global auto-dismissing floating toasts.
 */
export function ToastBridge({ error, success, onClearError, onClearSuccess }) {
  const toast = useToast();

  useEffect(() => {
    if (error && toast) {
      toast.showError(error);
      onClearError?.();
    }
  }, [error, toast, onClearError]);

  useEffect(() => {
    if (success && toast) {
      toast.showSuccess(success);
      onClearSuccess?.();
    }
  }, [success, toast, onClearSuccess]);

  return null;
}
