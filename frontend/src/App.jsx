import { Routes, Route, BrowserRouter, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { AdminAuthProvider } from './contexts/AdminAuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import MainLayout from './components/layout/MainLayout'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import QuizPage from './pages/QuizPage'
import LearningPage from './pages/LearningPage'
import LearningPathPage from './pages/LearningPathPage'
import LearningPathDetailPage from './pages/LearningPathDetailPage'
import ReviewDashboard from './pages/ReviewDashboard'
import ProtectedRoute from './components/ProtectedRoute'
import AnalyticsPage from './pages/AnalyticsPage'
import StudyGroupsPage from './pages/StudyGroupsPage'
import QuizTemplatesPage from './pages/QuizTemplatesPage'
import ContentRecommendationsPage from './pages/ContentRecommendationsPage'
import ProgressReportsPage from './pages/ProgressReportsPage'
import AdvancedAnalyticsPage from './pages/AdvancedAnalyticsPage'
import LeaderboardPage from './pages/LeaderboardPage'
import BadgesPage from './pages/BadgesPage'
import CertificatesPage from './pages/CertificatesPage'
import PWAInstallPrompt from './components/PWAInstallPrompt'
import InitialAssessmentPage from './pages/InitialAssessmentPage'
import QuizSelectionPage from './pages/QuizSelectionPage'
import LiveQuizAttemptPage from './pages/LiveQuizAttemptPage'
import LandingPage from './pages/LandingPage'
import LiveQuizNotifications from './components/LiveQuizNotifications'

// Admin pages
import AdminLoginPage from './pages/admin/AdminLoginPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminCreateQuizPage from './pages/admin/AdminCreateQuizPage'
import AdminQuizListPage from './pages/admin/AdminQuizListPage'
import AdminEditQuizPage from './pages/admin/AdminEditQuizPage'
import AdminStudentsPage from './pages/admin/AdminStudentsPage'
import AdminResultsPage from './pages/admin/AdminResultsPage'
import AdminQuestionBankPage from './pages/admin/AdminQuestionBankPage'
import AdminAnnouncementsPage from './pages/admin/AdminAnnouncementsPage'
import AdminActivityLogsPage from './pages/admin/AdminActivityLogsPage'
import AdminProtectedRoute from './components/AdminProtectedRoute'

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <AdminAuthProvider>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Admin routes */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin/dashboard" element={<AdminProtectedRoute><AdminDashboardPage /></AdminProtectedRoute>} />
              <Route path="/admin/quizzes" element={<AdminProtectedRoute><AdminQuizListPage /></AdminProtectedRoute>} />
              <Route path="/admin/quizzes/create" element={<AdminProtectedRoute><AdminCreateQuizPage /></AdminProtectedRoute>} />
              <Route path="/admin/quizzes/edit/:quizCode" element={<AdminProtectedRoute><AdminEditQuizPage /></AdminProtectedRoute>} />
              <Route path="/admin/students" element={<AdminProtectedRoute><AdminStudentsPage /></AdminProtectedRoute>} />
              <Route path="/admin/results" element={<AdminProtectedRoute><AdminResultsPage /></AdminProtectedRoute>} />
              <Route path="/admin/question-bank" element={<AdminProtectedRoute><AdminQuestionBankPage /></AdminProtectedRoute>} />
              <Route path="/admin/announcements" element={<AdminProtectedRoute><AdminAnnouncementsPage /></AdminProtectedRoute>} />
              <Route path="/admin/activity-logs" element={<AdminProtectedRoute><AdminActivityLogsPage /></AdminProtectedRoute>} />

              {/* Protected student routes — all wrapped in MainLayout */}
              <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="quiz" element={<QuizPage />} />
                <Route path="quiz-selection" element={<QuizSelectionPage />} />
                <Route path="live-quiz/:quizCode" element={<LiveQuizAttemptPage />} />
                <Route path="learning" element={<LearningPage />} />
                <Route path="learning-path" element={<LearningPathPage />} />
                <Route path="learning-path/:id" element={<LearningPathDetailPage />} />
                <Route path="reviews" element={<ReviewDashboard />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="advanced-analytics" element={<AdvancedAnalyticsPage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="study-groups" element={<StudyGroupsPage />} />
                <Route path="quiz-templates" element={<QuizTemplatesPage />} />
                <Route path="content-recommendations" element={<ContentRecommendationsPage />} />
                <Route path="progress-reports" element={<ProgressReportsPage />} />
                <Route path="badges" element={<BadgesPage />} />
                <Route path="certificates" element={<CertificatesPage />} />
                <Route path="assessment" element={<InitialAssessmentPage />} />
                <Route path="landing" element={<LandingPage />} />
              </Route>

              {/* Catch-all redirect */}
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>

            <LiveQuizNotifications />
            <PWAInstallPrompt />
          </AdminAuthProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App