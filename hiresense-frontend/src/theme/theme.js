import { createTheme } from '@mui/material/styles';

/**
 * HireFlow Global Design System (shadcn/ui-inspired Zinc + Indigo palette).
 * Applied globally via ThemeProvider in App.js so every MUI component
 * and custom UI primitive shares consistent tokens, borders, and focus rings.
 */
const tokens = {
  bg: '#fafafa',
  surface: '#ffffff',
  muted: '#f4f4f5',
  border: '#e4e4e7',
  borderHover: '#d4d4d8',
  textPrimary: '#09090b',
  textSecondary: '#71717a',
  primary: '#18181b',
  primaryHover: '#27272a',
  accent: '#4f46e5',
  accentHover: '#4338ca',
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
      light: '#3f3f46',
      dark: '#09090b',
      contrastText: '#fafafa',
    },
    secondary: {
      main: tokens.accent,
      light: '#6366f1',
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
        'html, body': {
          backgroundColor: tokens.bg,
          color: tokens.textPrimary,
          overflowX: 'hidden',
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
          fontWeight: 500,
          borderRadius: 8,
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
          color: '#fafafa',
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
            borderColor: tokens.border,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: tokens.borderHover,
          },
          '&.Mui-focused': {
            boxShadow: '0 0 0 3px rgba(24, 24, 27, 0.08)',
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
            fontWeight: 500,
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
            backgroundColor: '#fafafa',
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
