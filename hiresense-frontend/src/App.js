import RequestProgress from './components/ui/RequestProgress';
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import PageLoader from './components/ui/PageLoader';

import theme from './theme/theme';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './routes/ProtectedRoute';

// Auth
import LoginPage from './pages/auth/LoginPage';
import SetupPage from './pages/auth/SetupPage';
import OAuthCallbackPage from './pages/auth/OAuthCallbackPage';

// Shared
import UnauthorizedPage from './pages/UnauthorizedPage';

// Public
const LandingPage = React.lazy(() => import('./pages/LandingPage'));
const RegisterPage = React.lazy(() => import('./pages/auth/RegisterPage'));
const PublicApplyPage = React.lazy(() => import('./pages/public/PublicApplyPage'));
const HealthCheckPage = React.lazy(() => import('./pages/public/HealthCheckPage'));
const ActivateAccountPage = React.lazy(() => import('./pages/auth/ActivateAccountPage'));
const ResetPasswordPage = React.lazy(() => import('./pages/auth/ResetPasswordPage'));

// Candidate Portal
const CandidatePortalPage = React.lazy(() => import('./pages/candidate/CandidatePortalPage'));
const CandidateAssessmentPage = React.lazy(() => import('./pages/candidate/CandidateAssessmentPage'));
const CandidateAiInterviewPage = React.lazy(() => import('./pages/candidate/CandidateAiInterviewPage'));

// Admin pages (Phase 2+ — placeholders for now)
const AdminHiringDrivesPage  = React.lazy(() => import('./pages/admin/AdminHiringDrivesPage'));
const AdminCandidatesPage    = React.lazy(() => import('./pages/admin/AdminCandidatesPage'));
const AdminRankingsPage      = React.lazy(() => import('./pages/admin/AdminRankingsPage'));
const AdminDriveOperationsPage = React.lazy(() => import('./pages/admin/AdminDriveOperationsPage'));
const AdminBillingDashboardPage = React.lazy(() => import('./pages/admin/AdminBillingDashboardPage'));
const AdminDocumentsPage = React.lazy(() => import('./pages/admin/AdminDocumentsPage'));
const AdminTeamRolesPage = React.lazy(() => import('./pages/admin/AdminTeamRolesPage'));
const AdminTalentLeaderboardPage = React.lazy(() => import('./pages/admin/AdminTalentLeaderboardPage'));

// Phase 3
const AdminCandidateDetailPage = React.lazy(() => import('./pages/admin/AdminCandidateDetailPage'));
const AdminRoundsPage          = React.lazy(() => import('./pages/admin/AdminRoundsPage'));
const AdminInterviewersPage    = React.lazy(() => import('./pages/admin/AdminInterviewersPage'));

const CompanyVerificationPage = React.lazy(() => import('./pages/admin/CompanyVerificationPage'));
const VerificationReviewsPage = React.lazy(() => import('./pages/superadmin/VerificationReviewsPage'));

// Super Admin
const SuperAdminCompaniesPage = React.lazy(() => import('./pages/superadmin/SuperAdminCompaniesPage'));
const SuperAdminDashboardPage = React.lazy(() => import('./pages/superadmin/SuperAdminDashboardPage'));

// Interviewer pages
const InterviewerAssignmentsPage     = React.lazy(() => import('./pages/interviewer/InterviewerAssignmentsPage'));
const InterviewSessionPage           = React.lazy(() => import('./pages/interviewer/InterviewSessionPage'));
const InterviewerCandidateProfilePage = React.lazy(() => import('./pages/interviewer/InterviewerCandidateProfilePage'));
const InterviewerQuestionsPage       = React.lazy(() => import('./pages/interviewer/InterviewerQuestionsPage'));

function App() {
  return (
    <ThemeProvider theme={theme}>
      <RequestProgress />
      <CssBaseline />
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
          <React.Suspense fallback={<PageLoader variant="fullscreen" message="Loading HireFlow workspace..." />}>
            <Routes>
              {/* Public */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/setup" element={<SetupPage />} />
              <Route path="/oauth-callback" element={<OAuthCallbackPage />} />
              <Route path="/activate-account" element={<ActivateAccountPage />} />
              <Route path="/forgot-password" element={<ResetPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/apply/:slug" element={<PublicApplyPage />} />
              <Route path="/health" element={<HealthCheckPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              <Route path="/admin/verification" element={
                <ProtectedRoute allowedRoles={['COMPANY_ADMIN']} requiredPermissions={['TEAM_MANAGE']}>
                  <CompanyVerificationPage />
                </ProtectedRoute>
              } />
              <Route path="/appeals" element={
                <ProtectedRoute allowedRoles={['BADGE_REVIEWER']}><VerificationReviewsPage /></ProtectedRoute>
              } />
              <Route path="/super-admin/verification" element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN']}><VerificationReviewsPage /></ProtectedRoute>
              } />
              {/* Company Admin */}
              <Route
                path="/admin/hiring-drives"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['DRIVES_VIEW', 'DRIVES_MANAGE', 'CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'RANKINGS_DECIDE']}
                  >
                    <AdminHiringDrivesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/hiring-drives/:hiringDriveId/candidates"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'DRIVES_VIEW', 'RANKINGS_DECIDE']}
                  >
                    <AdminCandidatesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/hiring-drives/:hiringDriveId/rankings"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['RANKINGS_DECIDE', 'DRIVES_VIEW']}
                  >
                    <AdminRankingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/hiring-drives/:hiringDriveId/operations"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['DRIVES_VIEW', 'DRIVES_MANAGE', 'RANKINGS_DECIDE']}
                  >
                    <AdminDriveOperationsPage />
                  </ProtectedRoute>
                }
              />

              {/* Phase 3 */}
              <Route
                path="/admin/hiring-drives/:hiringDriveId/rounds"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['ROUNDS_MANAGE', 'DRIVES_VIEW', 'DRIVES_MANAGE']}
                  >
                    <AdminRoundsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/candidates/:candidateId"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'DRIVES_VIEW', 'RANKINGS_DECIDE']}
                  >
                    <AdminCandidateDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/interviewers"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['TEAM_MANAGE', 'DRIVES_MANAGE']}
                  >
                    <AdminInterviewersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/documents"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['DOCUMENTS_VIEW', 'DOCUMENTS_MANAGE', 'DOCUMENTS_SIGN']}
                  >
                    <AdminDocumentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/talent-leaderboard"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['CANDIDATES_VIEW', 'CANDIDATES_MANAGE', 'DRIVES_VIEW']}
                  >
                    <AdminTalentLeaderboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/team-roles"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['TEAM_MANAGE']}
                  >
                    <AdminTeamRolesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/billing"
                element={
                  <ProtectedRoute
                    allowedRoles={['COMPANY_ADMIN']}
                    requiredPermissions={['BILLING_VIEW']}
                  >
                    <AdminBillingDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Interviewer */}
              <Route
                path="/interviewer/assignments"
                element={
                  <ProtectedRoute allowedRoles={['INTERVIEWER']}>
                    <InterviewerAssignmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interviewer/sessions/:sessionId"
                element={
                  <ProtectedRoute allowedRoles={['INTERVIEWER']}>
                    <InterviewSessionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interviewer/candidates/:candidateId/profile"
                element={
                  <ProtectedRoute allowedRoles={['INTERVIEWER']}>
                    <InterviewerCandidateProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/interviewer/candidates/:candidateId/rounds/:roundId/questions"
                element={
                  <ProtectedRoute allowedRoles={['INTERVIEWER']}>
                    <InterviewerQuestionsPage />
                  </ProtectedRoute>
                }
              />

              {/* Super Admin */}
              <Route
                path="/super-admin/companies"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <SuperAdminCompaniesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/super-admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <SuperAdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              {/* Candidate Portal */}
              <Route
                path="/candidate/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['CANDIDATE']}>
                    <CandidatePortalPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/assessments/:roundId"
                element={
                  <ProtectedRoute allowedRoles={['CANDIDATE']}>
                    <CandidateAssessmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/candidate/ai-interview/:roundId"
                element={
                  <ProtectedRoute allowedRoles={['CANDIDATE']}>
                    <CandidateAiInterviewPage />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </React.Suspense>
        </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
