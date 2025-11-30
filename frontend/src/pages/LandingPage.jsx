import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

// ✅ Add timeout to axios requests
const axiosWithTimeout = axios.create({
  timeout: 5000 // 5 second timeout
});

export default function LandingPage() {
  const { user } = useAuth();
  const { darkMode } = useTheme();
  const navigate = useNavigate();

  const [recommendations, setRecommendations] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.studentId) {
      fetchLandingData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchLandingData = async () => {
    try {
      setLoading(true);
      setError('');
      const studentId = user.studentId;

      console.log('🔄 Fetching landing page data for:', studentId);

      // ✅ Fetch with individual error handling
      let statsData = null;
      let quizHistory = [];
      let learningPaths = [];

      // Fetch Stats (Most Important)
      try {
        console.log('📊 Fetching stats...');
        const statsRes = await axiosWithTimeout.get(`${API_URL}/gamification/student/${studentId}`);
        statsData = statsRes.data;
        console.log('✅ Stats loaded:', statsData);
      } catch (err) {
        console.warn('⚠️ Stats failed, using defaults');
        statsData = {
          totalXP: 0,
          currentLevel: 1,
          currentStreak: 0
        };
      }

      // Fetch Quiz History (For Recommendations)
      try {
        console.log('📚 Fetching quiz history...');
        const historyRes = await axiosWithTimeout.get(`${API_URL}/quiz/history/${studentId}`);
        quizHistory = historyRes.data.quizzes || [];
        console.log('✅ Quiz history loaded:', quizHistory.length, 'quizzes');
      } catch (err) {
        console.warn('⚠️ Quiz history failed, using empty array');
        quizHistory = [];
      }

      // Fetch Learning Paths (Optional)
      try {
        console.log('🎯 Fetching learning paths...');
        const learningPathRes = await axiosWithTimeout.get(`${API_URL}/learning-path/student/${studentId}`);
        learningPaths = learningPathRes.data || [];
        console.log('✅ Learning paths loaded:', learningPaths.length, 'paths');
      } catch (err) {
        console.warn('⚠️ Learning paths failed, using empty array');
        learningPaths = [];
      }

      // Set stats
      setStats(statsData);

      // Generate recommendations
      const recommendationsList = generateRecommendations(
        quizHistory,
        learningPaths,
        statsData.currentLevel
      );

      console.log('✅ Generated', recommendationsList.length, 'recommendations');
      setRecommendations(recommendationsList);
      setLoading(false);

    } catch (err) {
      console.error('❌ Error fetching landing data:', err);
      setError('Failed to load some data. You can still browse quizzes below.');
      
      // ✅ Set default values even on error
      setStats({
        totalXP: 0,
        currentLevel: 1,
        currentStreak: 0
      });
      setRecommendations(getDefaultRecommendations());
      setLoading(false);
    }
  };

  // ✅ Default recommendations if API fails
  const getDefaultRecommendations = () => {
    return [
      {
        topic: 'Python',
        difficulty: 'easy',
        reason: 'Start your coding journey',
        type: 'new',
        priority: 1
      },
      {
        topic: 'JavaScript',
        difficulty: 'easy',
        reason: 'Learn web development basics',
        type: 'new',
        priority: 2
      },
      {
        topic: 'React',
        difficulty: 'medium',
        reason: 'Build modern web apps',
        type: 'new',
        priority: 3
      },
      {
        topic: 'Data Structures',
        difficulty: 'medium',
        reason: 'Master algorithms',
        type: 'new',
        priority: 4
      },
      {
        topic: 'Node.js',
        difficulty: 'medium',
        reason: 'Backend development',
        type: 'new',
        priority: 5
      }
    ];
  };

  const generateRecommendations = (quizHistory, learningPaths, currentLevel) => {
    const recommendations = [];

    // Weak topics
    const weakTopics = quizHistory
      .filter(q => q.score < 70)
      .map(q => q.topic)
      .filter((topic, index, self) => self.indexOf(topic) === index)
      .slice(0, 3);

    weakTopics.forEach(topic => {
      const lastScore = quizHistory.find(q => q.topic === topic)?.score || 0;
      recommendations.push({
        topic,
        difficulty: 'medium',
        reason: `Improve ${topic} (Last score: ${lastScore}%)`,
        type: 'improvement',
        priority: 1
      });
    });

    // Learning paths
    learningPaths.forEach(path => {
      if (path.completedTopics && path.completedTopics.length < path.totalTopics) {
        const nextTopic = path.topics?.find(t => !path.completedTopics.includes(t)) || path.name;
        recommendations.push({
          topic: nextTopic,
          difficulty: path.difficulty || 'medium',
          reason: `Continue "${path.name}" learning path`,
          type: 'learning-path',
          priority: 2
        });
      }
    });

    // Popular topics
    const popularTopics = ['Python', 'JavaScript', 'React', 'Node.js', 'Data Structures', 'CSS', 'HTML', 'SQL', 'Git'];
    const attemptedTopics = quizHistory.map(q => q.topic);

    popularTopics.forEach(topic => {
      if (!attemptedTopics.includes(topic)) {
        recommendations.push({
          topic,
          difficulty: 'easy',
          reason: `Try ${topic} basics`,
          type: 'new',
          priority: 3
        });
      }
    });

    // Challenge for high-level users
    if (currentLevel >= 5) {
      recommendations.push({
        topic: 'Advanced Algorithms',
        difficulty: 'hard',
        reason: 'Challenge yourself!',
        type: 'challenge',
        priority: 4
      });
    }

    // Return top 10 or defaults if empty
    const filtered = recommendations
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 10);

    return filtered.length > 0 ? filtered : getDefaultRecommendations();
  };

  const handleStartQuiz = () => {
    const quiz = recommendations[currentIndex];
    navigate('/quiz', {
      state: {
        topic: quiz.topic,
        difficulty: quiz.difficulty,
        fromLanding: true
      }
    });
  };

  const handleSkip = () => {
    setCurrentIndex((prev) => (prev + 1) % recommendations.length);
  };

  const handlePrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? recommendations.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % recommendations.length);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-purple-500 to-indigo-600">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-white mb-4"></div>
        <p className="text-white text-xl">Loading your personalized dashboard...</p>
      </div>
    );
  }

  const currentQuiz = recommendations[currentIndex];

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-gray-900' : 'bg-gradient-to-br from-purple-500 to-indigo-600'} py-8`}>
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">
            Welcome back, {user?.name || 'Student'}! 🎯
          </h1>
          <p className="text-xl text-white opacity-90 mb-4">
            Ready to level up your skills today?
          </p>
          {stats?.currentStreak > 0 && (
            <div className="inline-block bg-orange-500 text-white px-4 py-2 rounded-full font-bold">
              🔥 {stats.currentStreak} day streak!
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 bg-yellow-100 border border-yellow-400 text-yellow-800 px-4 py-3 rounded-lg">
            ⚠️ {error}
          </div>
        )}

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Quiz Recommendations */}
          <div className="lg:col-span-2">
            <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-lg shadow-2xl p-6`}>
              <h2 className="text-2xl font-bold mb-6">📝 Recommended For You</h2>

              {/* Quiz Card */}
              <div className="bg-gradient-to-br from-purple-500 to-indigo-600 text-white rounded-lg p-8 mb-6">
                <div className="mb-4">
                  <span className={`inline-block px-3 py-1 rounded-full text-sm font-bold ${
                    currentQuiz.type === 'improvement' ? 'bg-red-500' :
                    currentQuiz.type === 'learning-path' ? 'bg-blue-500' :
                    currentQuiz.type === 'new' ? 'bg-green-500' : 'bg-yellow-500'
                  }`}>
                    {currentQuiz.type.toUpperCase().replace('-', ' ')}
                  </span>
                </div>

                <h3 className="text-4xl font-bold mb-3">{currentQuiz.topic}</h3>
                <p className="text-xl mb-6 opacity-90">{currentQuiz.reason}</p>

                <div className="flex flex-wrap gap-2 mb-6">
                  <span className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm">
                    {currentQuiz.difficulty.toUpperCase()}
                  </span>
                  <span className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm">
                    50 Questions
                  </span>
                  <span className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm">
                    ~20 minutes
                  </span>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleStartQuiz}
                    className="bg-white text-purple-600 px-8 py-3 rounded-lg font-bold hover:bg-gray-100 transition"
                  >
                    ▶ Start Quiz
                  </button>
                  <button
                    onClick={handleSkip}
                    className="border-2 border-white text-white px-6 py-3 rounded-lg font-bold hover:bg-white hover:text-purple-600 transition"
                  >
                    ⏭ Skip
                  </button>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between items-center">
                <button
                  onClick={handlePrevious}
                  className={`${darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-200 hover:bg-gray-300'} p-3 rounded-lg transition`}
                >
                  ◀ Previous
                </button>
                <span className="text-gray-600 font-medium">
                  {currentIndex + 1} / {recommendations.length}
                </span>
                <button
                  onClick={handleNext}
                  className={`${darkMode ? 'bg-gray-700 hover:bg-gray-600' : 'bg-gray-200 hover:bg-gray-300'} p-3 rounded-lg transition`}
                >
                  Next ▶
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel - Stats */}
          <div className="space-y-6">
            {/* Stats Card */}
            <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-lg shadow-2xl p-6`}>
              <h2 className="text-xl font-bold mb-4">📊 Your Progress</h2>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-gray-600">Total XP</span>
                    <span className="font-bold text-xl">💎 {stats?.totalXP || 0}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(((stats?.totalXP || 0) % 1000) / 10, 100)}%` }}
                    ></div>
                  </div>
                </div>

                <div className="border-t pt-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span>Current Level</span>
                    <span className="bg-blue-500 text-white px-3 py-1 rounded-full font-bold">
                      ⭐ Level {stats?.currentLevel || 1}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Current Streak</span>
                    <span className="bg-orange-500 text-white px-3 py-1 rounded-full font-bold">
                      🔥 {stats?.currentStreak || 0} days
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-lg shadow-2xl p-6`}>
              <h2 className="text-xl font-bold mb-4">🎯 Quick Actions</h2>
              <div className="space-y-2">
                <button
                  onClick={() => navigate('/quiz-selection')}
                  className="w-full border-2 border-blue-500 text-blue-500 px-4 py-2 rounded-lg hover:bg-blue-500 hover:text-white transition font-medium"
                >
                  Browse All Quizzes
                </button>
                <button
                  onClick={() => navigate('/learning-path')}
                  className="w-full border-2 border-blue-500 text-blue-500 px-4 py-2 rounded-lg hover:bg-blue-500 hover:text-white transition font-medium"
                >
                  View Learning Paths
                </button>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="w-full border-2 border-blue-500 text-blue-500 px-4 py-2 rounded-lg hover:bg-blue-500 hover:text-white transition font-medium"
                >
                  View Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}