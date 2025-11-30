# Student Skill Enhancer - Frontend

## 🚀 Quick Start

```bash
npm install
npm run dev
```

## 📱 Features

### Phase 1
- ✅ Adaptive Learning Paths
- ✅ Spaced Repetition System
- ✅ Gamification (XP, Levels, Badges)
- ✅ AI Chatbot Assistant
- ✅ Advanced Analytics Dashboard

### Phase 2
- ✅ Collaborative Learning (Study Groups)
- ✅ Advanced Quiz Features (Templates + Timed)
- ✅ AI-Powered Content Recommendations
- ✅ Progress Reports & Certificates
- ✅ Mobile Optimization & PWA

## 🎨 Tech Stack

- **React 18** - UI Framework
- **Vite** - Build Tool
- **Tailwind CSS** - Styling
- **React Router** - Navigation
- **Axios** - HTTP Client
- **Lucide React** - Icons
- **Vite PWA** - Progressive Web App

## 📂 Project Structure

```
src/
├── components/         # Reusable components
│   ├── layout/        # Layout components
│   ├── ErrorBoundary.jsx
│   ├── LoadingScreen.jsx
│   ├── PWAInstallPrompt.jsx
│   ├── QuizCreator.jsx
│   └── TimedQuiz.jsx
├── contexts/          # React contexts
│   ├── AuthContext.jsx
│   └── ThemeContext.jsx
├── pages/             # Page components
│   ├── DashboardPage.jsx
│   ├── QuizPage.jsx
│   ├── LearningPathPage.jsx
│   ├── AnalyticsPage.jsx
│   ├── StudyGroupsPage.jsx
│   ├── ContentRecommendationsPage.jsx
│   ├── ProgressReportsPage.jsx
│   └── ...
├── utils/             # Helper functions
│   └── helpers.js
├── App.jsx            # Main app component
├── main.jsx           # Entry point
└── index.css          # Global styles
```

## 🎯 Key Pages

- **/dashboard** - Overview & quick actions
- **/quiz** - Take AI-generated quizzes
- **/learning-path** - Adaptive learning paths
- **/reviews** - Spaced repetition reviews
- **/analytics** - Performance analytics
- **/study-groups** - Collaborative learning
- **/content-recommendations** - AI-powered resources
- **/progress-reports** - Reports & certificates
- **/quiz-templates** - Custom quiz creation

## 📱 Mobile Features

- Responsive design (mobile-first)
- Bottom navigation on mobile
- PWA installation support
- Offline caching
- Touch-friendly UI (44px tap targets)

## 🔧 Environment Variables

Create `.env` file:
```
VITE_API_URL=http://localhost:3001
```

## 🚀 Deployment

```bash
npm run build
npm run preview
```

## 📝 Notes

- Dark mode support (auto-detects system preference)
- Authenticated routes protected
- API calls to backend at http://localhost:3001
- Google Sheets integration for data storage
- Gemini AI for intelligent features
