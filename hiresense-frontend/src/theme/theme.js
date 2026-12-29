import { createTheme } from '@mui/material/styles';

/**
 * HireFlow Global Design System (navy and blue palette).
 * Applied globally via ThemeProvider in App.js so every MUI component
 * and custom UI primitive shares consistent tokens, borders, and focus rings.
 */
const tokens = {
  bg: '#f5f8fc',
  surface: '#ffffff',
  muted: '#edf3fc',
  border: '#dce4ef',
  borderHover: '#b5c4da',
  textPrimary: '#102349',
  textSecondary: '#546681',
  primary: '#205de3',
  primaryHover: '#1747b8',
  accent: '#205de3',
  accentHover: '#1747b8',
  danger: '#dc2626',
  dangerHover: '#b91c1c',
  success: '#059669',
  warning: '#d97706',
  info: '#2563eb',
};

const theme = createTheme({
  palette: {
    primary: {
      main: tokens.primary,
      light: '#6796ff',
      dark: tokens.primaryHover,
      contrastText: '#f5f8fc',
    },
    secondary: {
      main: tokens.accent,
      light: '#6796ff',
      dark: tokens.accentHover,
      contrastText: '#ffffff',
    },
    error: {
      main: tokens.danger,
      dark: tokens.dangerHover,
    },
    warning: {
      main: tokens.warning,
    },
    success: {
      main: tokens.success,
    },
    info: {
      main: tokens.info,
    },
    divider: tokens.border,
    text: {
      primary: tokens.textPrimary,
      secondary: tokens.textSecondary,
    },
    background: {
      default: tokens.bg,
      paper: tokens.surface,
    },
  },
  typography: {
    fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.025em', color: tokens.textPrimary },
    h5: { fontWeight: 600, letterSpacing: '-0.02em', color: tokens.textPrimary },
    h6: { fontWeight: 600, letterSpacing: '-0.015em', color: tokens.textPrimary },
    subtitle1: { fontWeight: 500, color: tokens.textPrimary },
    subtitle2: { fontWeight: 500, color: tokens.textSecondary },
    body2: { color: tokens.textSecondary },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':focus-visible, .MuiButtonBase-root.Mui-focusVisible': {
          outline: '3px solid #568aff',
          outlineOffset: 2,
        },
        'html, body': {
          backgroundColor: tokens.bg,
          color: tokens.textPrimary,
          overflowX: 'clip',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          borderRadius: 9,
          fontSize: '0.875rem',
          transition: 'all 150ms cubic-bezier(0.4, 0, 0.2, 1)',
        },
        sizeMedium: {
          padding: '7px 14px',
        },
        sizeSmall: {
          padding: '4px 10px',
          fontSize: '0.8125rem',
        },
        sizeLarge: {
          padding: '10px 18px',
        },
        containedPrimary: {
          backgroundColor: tokens.primary,
          color: '#f5f8fc',
          '&:hover': {
            backgroundColor: tokens.primaryHover,
          },
        },
        outlined: {
          borderColor: tokens.border,
          color: tokens.textPrimary,
          backgroundColor: tokens.surface,
          '&:hover': {
            backgroundColor: tokens.muted,
            borderColor: tokens.borderHover,
          },
        },
        text: {
          color: tokens.textPrimary,
          '&:hover': {
            backgroundColor: tokens.muted,
          },
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundColor: tokens.surface,
          border: `1px solid ${tokens.border}`,
          borderRadius: 12,
          boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.03)',
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
        outlined: {
          borderColor: tokens.border,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: tokens.surface,
          fontSize: '0.875rem',
          transition: 'box-shadow 150ms ease, border-color 150ms ease',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: tokens.borderHover,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: tokens.borderHover,
          },
          '&.Mui-focused': {
            boxShadow: '0 0 0 3px rgba(32, 93, 227, 0.08)',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: tokens.primary,
            borderWidth: '1px',
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '0.875rem',
          color: tokens.textSecondary,
          '&.Mui-focused': {
            color: tokens.textPrimary,
          },
        },
      },
    },
    MuiTableContainer: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          border: `1px solid ${tokens.border}`,
          backgroundColor: tokens.surface,
          boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.03)',
          maxWidth: '100%',
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          backgroundColor: tokens.bg,
          '& .MuiTableCell-head': {
            color: tokens.textSecondary,
            fontWeight: 600,
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            borderBottom: `1px solid ${tokens.border}`,
            paddingTop: 12,
            paddingBottom: 12,
          },
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 120ms ease',
          '&:hover': {
            backgroundColor: '#f5f8fc',
          },
          '&:last-child td': {
            borderBottom: 0,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${tokens.border}`,
          fontSize: '0.875rem',
          paddingTop: 12,
          paddingBottom: 12,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 6,
          fontWeight: 500,
          fontSize: '0.75rem',
          height: 24,
        },
        outlined: {
          borderColor: tokens.border,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 12,
          border: `1px solid ${tokens.border}`,
          boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.1), 0 4px 10px -6px rgb(0 0 0 / 0.1)',
          '@media (max-width:600px)': {
            margin: 12,
            width: 'calc(100% - 24px)',
            maxWidth: 'calc(100% - 24px)',
            maxHeight: 'calc(100% - 24px)',
          },
        },
      },
      defaultProps: {
        slotProps: {
          backdrop: {
            sx: {
              backgroundColor: 'rgba(9, 9, 11, 0.4)',
              backdropFilter: 'blur(4px)',
            },
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: '1.125rem',
          fontWeight: 600,
          letterSpacing: '-0.015em',
          paddingBottom: 8,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          border: '1px solid',
          fontSize: '0.875rem',
        },
        standardError: {
          backgroundColor: '#fef2f2',
          borderColor: '#fecaca',
          color: '#991b1b',
        },
        standardSuccess: {
          backgroundColor: '#ecfdf5',
          borderColor: '#a7f3d0',
          color: '#065f46',
        },
        standardWarning: {
          backgroundColor: '#fffbeb',
          borderColor: '#fde68a',
          color: '#92400e',
        },
        standardInfo: {
          backgroundColor: '#eff6ff',
          borderColor: '#bfdbfe',
          color: '#1e40af',
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 8,
          border: `1px solid ${tokens.border}`,
          boxShadow: '0 4px 12px rgb(0 0 0 / 0.08)',
          marginTop: 4,
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          fontSize: '0.875rem',
          borderRadius: 6,
          margin: '2px 4px',
          '&:hover': {
            backgroundColor: tokens.muted,
          },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          backgroundColor: tokens.primary,
          height: 2,
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          fontSize: '0.875rem',
          color: tokens.textSecondary,
          '&.Mui-selected': {
            color: tokens.textPrimary,
            fontWeight: 600,
          },
        },
      },
    },
    MuiDivider: {
      styleOverrides: {
        root: {
          borderColor: tokens.border,
        },
      },
    },
  },
});

export { tokens };
export default theme;
