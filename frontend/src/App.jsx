import { Routes, Route, BrowserRouter, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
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
import PWAInstallPrompt from './components/PWAInstallPrompt'
import BottomNav from './components/BottomNav' // Add this import
import InitialAssessmentPage from './pages/InitialAssessmentPage'
import QuizSelectionPage from './pages/QuizSelectionPage'
import LandingPage from './pages/LandingPage'

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            
            <Route element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="quiz" element={<QuizPage />} />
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
              <Route path="/assessment" element={<InitialAssessmentPage />} />
              <Route 
                path="/quiz-selection" 
                element={
                  <ProtectedRoute>
                    <QuizSelectionPage />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/quiz" 
                element={
                  <ProtectedRoute>
                    <QuizPage />
                  </ProtectedRoute>
                } 
              />
              <Route path="/landing" element={<LandingPage />} />
            </Route>
          </Routes>
          
          <PWAInstallPrompt />
          <BottomNav /> {/* Add this component */}
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

export default App