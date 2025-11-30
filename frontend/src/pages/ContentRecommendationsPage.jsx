import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import {
  BookOpen,
  Video,
  FileText,
  GraduationCap,
  Bookmark,
  Search,
  Loader,
  ExternalLink,
  TrendingUp,
  Sparkles,
  Play,
  CheckCircle
} from 'lucide-react'

export default function ContentRecommendationsPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [recommendations, setRecommendations] = useState([])
  const [bookmarks, setBookmarks] = useState([])
  const [library, setLibrary] = useState([])
  const [trending, setTrending] = useState([])
  const [activeTab, setActiveTab] = useState('recommended')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedType, setSelectedType] = useState('all')
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    if (user && user.studentId) {
      fetchContent()
    }
  }, [user])

  const fetchContent = async () => {
    try {
      setLoading(true)
      const [recsRes, bookmarksRes, libraryRes, trendingRes] = await Promise.all([
        axios.get(`http://localhost:3001/api/content/recommendations/${user.studentId}`),
        axios.get(`http://localhost:3001/api/content/bookmarks/${user.studentId}`),
        axios.get('http://localhost:3001/api/content/library'),
        axios.get('http://localhost:3001/api/content/trending')
      ])

      if (recsRes.data.ok) {
        setRecommendations(recsRes.data.recommendations)
      }

      if (bookmarksRes.data.ok) {
        setBookmarks(bookmarksRes.data.bookmarks)
      }

      if (libraryRes.data.ok) {
        setLibrary(libraryRes.data.content)
      }

      if (trendingRes.data.ok) {
        setTrending(trendingRes.data.trending)
      }
    } catch (err) {
      console.error('Error fetching content:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateRecommendations = async (topic) => {
    try {
      setGenerating(true)
      console.log('📚 Generating recommendations for:', topic)
      
      const response = await axios.post('http://localhost:3001/api/content/generate-recommendations', {
        studentId: user.studentId,
        topic,
        difficulty: 'intermediate',
        limit: 5
      })

      if (response.data.ok) {
        console.log('✅ Recommendations generated')
        fetchContent() // Refresh content
      }
    } catch (err) {
      console.error('❌ Error generating recommendations:', err)
    } finally {
      setGenerating(false)
    }
  }

  const handleBookmark = async (contentId) => {
    try {
      console.log('🔖 Bookmarking content:', contentId)
      
      const response = await axios.post('http://localhost:3001/api/content/bookmark', {
        studentId: user.studentId,
        contentId
      })

      if (response.data.ok) {
        console.log('✅ Bookmarked successfully')
        fetchContent() // Refresh to update bookmarks
      }
    } catch (err) {
      console.error('❌ Error bookmarking:', err)
    }
  }

  const handleCompleteContent = async (contentId) => {
    try {
      console.log('✅ Marking content complete:', contentId)
      
      const response = await axios.put('http://localhost:3001/api/content/bookmark/complete', {
        studentId: user.studentId,
        contentId
      })

      if (response.data.ok) {
        console.log('✅ Content marked complete')
        fetchContent() // Refresh to update status
      }
    } catch (err) {
      console.error('❌ Error marking complete:', err)
    }
  }

  const filteredLibrary = library.filter(content => {
    const matchesSearch = 
      content.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      content.topic.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesType = selectedType === 'all' || content.contentType === selectedType

    return matchesSearch && matchesType
  })

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <Loader className="h-12 w-12 animate-spin text-primary-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-3">
            <Sparkles className="h-8 w-8 text-primary-600" />
            Content Recommendations
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Discover personalized learning resources powered by AI
          </p>
        </div>

        {/* Trending Topics */}
        {trending.length > 0 && (
          <div className="mb-6 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg p-6 text-white">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-6 w-6" />
              <h2 className="text-xl font-bold">Trending Topics</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {trending.slice(0, 8).map(item => (
                <button
                  key={item.topic}
                  onClick={() => handleGenerateRecommendations(item.topic)}
                  disabled={generating}
                  className="bg-white/20 hover:bg-white/30 backdrop-blur-sm px-4 py-2 rounded-full text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {item.topic} ({item.count})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
          <nav className="flex gap-8">
            <button
              onClick={() => setActiveTab('recommended')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'recommended'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300'
              }`}
            >
              For You ({recommendations.length})
            </button>
            <button
              onClick={() => setActiveTab('library')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'library'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300'
              }`}
            >
              Browse Library ({library.length})
            </button>
            <button
              onClick={() => setActiveTab('bookmarks')}
              className={`pb-4 px-1 border-b-2 font-medium transition-colors ${
                activeTab === 'bookmarks'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-300'
              }`}
            >
              Saved ({bookmarks.length})
            </button>
          </nav>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <Loader className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400">Loading content...</p>
          </div>
        ) : (
          <>
            {/* Recommended Tab */}
            {activeTab === 'recommended' && (
              <div>
                {recommendations.length === 0 ? (
                  <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 text-center">
                    <Sparkles className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 dark:text-gray-400 mb-4">
                      No recommendations yet. Click on a trending topic or take quizzes to get personalized suggestions!
                    </p>
                    <button
                      onClick={() => handleGenerateRecommendations('Python')}
                      disabled={generating}
                      className="bg-primary-600 text-white px-6 py-2 rounded-md hover:bg-primary-700 disabled:opacity-50"
                    >
                      {generating ? 'Generating...' : 'Get Python Recommendations'}
                    </button>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {recommendations.map(content => (
                      <ContentCard
                        key={content.recommendationId}
                        content={content}
                        onBookmark={handleBookmark}
                        showBookmark={true}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Library Tab */}
            {activeTab === 'library' && (
              <div>
                {/* Search & Filter */}
                <div className="mb-6 flex gap-4">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search resources..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>

                  <select
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value)}
                    className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-700 dark:text-white"
                  >
                    <option value="all">All Types</option>
                    <option value="youtube">Videos</option>
                    <option value="article">Articles</option>
                    <option value="course">Courses</option>
                    <option value="documentation">Docs</option>
                  </select>
                </div>

                {filteredLibrary.length === 0 ? (
                  <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 text-center">
                    <BookOpen className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 dark:text-gray-400">
                      No resources found matching your search.
                    </p>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredLibrary.map(content => (
                      <ContentCard
                        key={content.contentId}
                        content={content}
                        onBookmark={handleBookmark}
                        showBookmark={true}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Bookmarks Tab */}
            {activeTab === 'bookmarks' && (
              <div>
                {bookmarks.length === 0 ? (
                  <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 text-center">
                    <Bookmark className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600 dark:text-gray-400">
                      No saved content yet. Start bookmarking resources to access them later!
                    </p>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {bookmarks.map(content => (
                      <ContentCard
                        key={content.bookmarkId}
                        content={content}
                        isBookmarked={true}
                        onComplete={handleCompleteContent}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// Content Card Component
function ContentCard({ content, onBookmark, onComplete, isBookmarked, showBookmark }) {
  const getIcon = (type) => {
    switch (type) {
      case 'youtube':
        return <Video className="h-5 w-5" />
      case 'article':
        return <FileText className="h-5 w-5" />
      case 'course':
        return <GraduationCap className="h-5 w-5" />
      default:
        return <BookOpen className="h-5 w-5" />
    }
  }

  const getTypeColor = (type) => {
    switch (type) {
      case 'youtube':
        return 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400'
      case 'article':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
      case 'course':
        return 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400'
      default:
        return 'bg-gray-100 text-gray-700 dark:bg-gray-900/20 dark:text-gray-400'
    }
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className={`p-2 rounded-lg ${getTypeColor(content.contentType)}`}>
          {getIcon(content.contentType)}
        </div>
        {showBookmark && !isBookmarked && (
          <button
            onClick={() => onBookmark(content.contentId)}
            className="text-gray-400 hover:text-yellow-500 transition-colors"
          >
            <Bookmark className="h-5 w-5" />
          </button>
        )}
        {isBookmarked && content.status === 'completed' && (
          <CheckCircle className="h-5 w-5 text-green-500" />
        )}
      </div>

      <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2 line-clamp-2">
        {content.title}
      </h3>

      {content.description && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2">
          {content.description}
        </p>
      )}

      <div className="flex items-center gap-2 mb-4">
        <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
          {content.topic}
        </span>
        {content.difficulty && (
          <span className={`px-2 py-1 rounded text-xs font-medium ${
            content.difficulty === 'beginner'
              ? 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400'
              : content.difficulty === 'intermediate'
              ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400'
              : 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400'
          }`}>
            {content.difficulty}
          </span>
        )}
      </div>

      <div className="flex gap-2">
        <a
          href={content.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 bg-primary-600 text-white py-2 px-4 rounded-md hover:bg-primary-700 flex items-center justify-center gap-2 font-medium text-sm"
        >
          {content.contentType === 'youtube' ? <Play className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
          {content.contentType === 'youtube' ? 'Watch' : 'Open'}
        </a>
        {isBookmarked && content.status !== 'completed' && (
          <button
            onClick={() => onComplete(content.contentId)}
            className="px-4 py-2 border border-green-600 text-green-600 rounded-md hover:bg-green-50 dark:hover:bg-green-900/20 font-medium text-sm"
          >
            Complete
          </button>
        )}
      </div>
    </div>
  )
}