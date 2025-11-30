import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import axios from 'axios'
import {
  Award,
  Download,
  Share2,
  Calendar,
  CheckCircle,
  Trophy,
  Star,
  Sparkles,
  Loader2,
  Gift,
  ExternalLink,
  Lock,
  Target
} from 'lucide-react'

export default function CertificatesPage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [certificates, setCertificates] = useState([])
  const [availableCerts, setAvailableCerts] = useState([])
  const [selectedCert, setSelectedCert] = useState(null)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    if (user?.studentId) {
      fetchCertificates()
      fetchAvailableCertificates()
    }
  }, [user])

  const fetchCertificates = async () => {
    try {
      setLoading(true)
      console.log('🏆 Fetching earned certificates...')

      const response = await axios.get(
        `http://localhost:3001/api/certificates/student/${user.studentId}`
      )

      if (response.data.ok) {
        setCertificates(response.data.certificates || [])
        console.log('✅ Certificates loaded:', response.data.certificates?.length || 0)
      }

    } catch (err) {
      console.error('❌ Error fetching certificates:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchAvailableCertificates = async () => {
    try {
      console.log('📋 Fetching available certificates...')

      const response = await axios.get(
        `http://localhost:3001/api/certificates/available/${user.studentId}`
      )

      if (response.data.ok) {
        setAvailableCerts(response.data.available || [])
        console.log('✅ Available certificates:', response.data.available?.length || 0)
      }

    } catch (err) {
      console.error('❌ Error fetching available certificates:', err)
    }
  }

  const generateCertificate = async (certType) => {
    try {
      setGenerating(true)
      console.log('🎨 Generating certificate:', certType)

      const response = await axios.post(
        'http://localhost:3001/api/certificates/generate',
        {
          studentId: user.studentId,
          certificateType: certType
        }
      )

      if (response.data.ok) {
        console.log('✅ Certificate generated!')
        alert('🎉 Certificate generated successfully!')
        fetchCertificates()
        fetchAvailableCertificates()
      } else {
        alert('Failed to generate certificate: ' + response.data.error)
      }

    } catch (err) {
      console.error('❌ Error generating certificate:', err)
      alert('Error generating certificate. Please try again.')
    } finally {
      setGenerating(false)
    }
  }

  const downloadCertificate = async (certId) => {
    try {
      console.log('📥 Downloading certificate:', certId)

      const response = await axios.get(
        `http://localhost:3001/api/certificates/download/${certId}`,
        { responseType: 'blob' }
      )

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `certificate-${certId}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.remove()

      console.log('✅ Certificate downloaded')

    } catch (err) {
      console.error('❌ Error downloading certificate:', err)
      alert('Download feature coming soon! Certificate will be available as PDF.')
    }
  }

  const shareCertificate = (cert) => {
    const shareText = `I just earned a ${cert.certificateType} certificate in ${cert.topic || 'Student Skill Enhancer'}! 🎓✨`
    
    if (navigator.share) {
      navigator.share({
        title: 'My Certificate',
        text: shareText,
        url: window.location.href
      })
    } else {
      // Fallback: Copy to clipboard
      navigator.clipboard.writeText(shareText)
      alert('Certificate link copied to clipboard!')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400">Loading certificates...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-accent-50 dark:from-neutral-900 dark:via-neutral-900 dark:to-neutral-800 pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 dark:text-neutral-50 mb-2 flex items-center gap-3">
            <Award className="h-10 w-10 text-primary-600" />
            Certificates
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400">
            Earn and showcase your learning achievements
          </p>
        </div>

        {/* Stats */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <StatCard
            icon={Trophy}
            label="Earned"
            value={certificates.length}
            color="yellow"
          />
          <StatCard
            icon={Target}
            label="Available"
            value={availableCerts.length}
            color="blue"
          />
          <StatCard
            icon={Lock}
            label="Locked"
            value={Math.max(0, 10 - certificates.length - availableCerts.length)}
            color="gray"
          />
        </div>

        {/* Available Certificates */}
        {availableCerts.length > 0 && (
          <div className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 flex items-center gap-2">
                <Gift className="h-6 w-6 text-green-500" />
                Ready to Claim ({availableCerts.length})
              </h2>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {availableCerts.map((cert) => (
                <AvailableCertCard
                  key={cert.type}
                  cert={cert}
                  onGenerate={generateCertificate}
                  generating={generating}
                />
              ))}
            </div>
          </div>
        )}

        {/* Earned Certificates */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
            <Award className="h-6 w-6 text-primary-600" />
            My Certificates ({certificates.length})
          </h2>

          {certificates.length === 0 ? (
            <div className="text-center py-20">
              <div className="relative inline-block mb-6">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full blur-xl opacity-30 animate-pulse"></div>
                <div className="relative p-6 bg-gradient-to-br from-primary-500 to-accent-500 rounded-2xl shadow-xl">
                  <Award className="h-16 w-16 text-white" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-4">
                No Certificates Yet
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 mb-8 max-w-md mx-auto">
                Complete quizzes and learning paths to earn your first certificate!
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {certificates.map((cert) => (
                <CertificateCard
                  key={cert.certificateId}
                  certificate={cert}
                  onView={setSelectedCert}
                  onDownload={downloadCertificate}
                  onShare={shareCertificate}
                />
              ))}
            </div>
          )}
        </div>

        {/* How to Earn Section */}
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-2xl p-8 border-2 border-purple-200 dark:border-purple-800">
          <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 mb-6 flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-purple-600" />
            How to Earn Certificates
          </h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-3">
                1
              </div>
              <h4 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">Complete Challenges</h4>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Finish quizzes, learning paths, and earn badges
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-purple-500 rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-3">
                2
              </div>
              <h4 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">Meet Requirements</h4>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Achieve minimum scores and complete all topics
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center text-white text-2xl font-bold mx-auto mb-3">
                3
              </div>
              <h4 className="font-bold text-neutral-900 dark:text-neutral-50 mb-2">Claim & Share</h4>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Generate your certificate and share your achievement
              </p>
            </div>
          </div>
        </div>

        {/* Certificate Detail Modal */}
        {selectedCert && (
          <CertificateModal
            certificate={selectedCert}
            onClose={() => setSelectedCert(null)}
            onDownload={() => downloadCertificate(selectedCert.certificateId)}
            onShare={() => shareCertificate(selectedCert)}
          />
        )}

      </div>
    </div>
  )
}

// Stat Card Component
function StatCard({ icon: IconComponent, label, value, color }) {
  const colors = {
    yellow: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400',
    blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    gray: 'bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-400'
  }

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-lg p-6 border border-neutral-200 dark:border-neutral-700">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-1">{label}</p>
          <p className="text-3xl font-bold text-neutral-900 dark:text-neutral-50">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${colors[color]}`}>
          <IconComponent className="h-8 w-8" />
        </div>
      </div>
    </div>
  )
}

// Available Certificate Card
function AvailableCertCard({ cert, onGenerate, generating }) {
  return (
    <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-2xl shadow-lg hover:shadow-xl transition-all p-6 border-2 border-green-500 ring-2 ring-green-500/20">
      {/* Badge */}
      <div className="flex items-center justify-between mb-4">
        <span className="px-3 py-1 bg-green-500 text-white rounded-full text-xs font-bold">
          READY TO CLAIM
        </span>
        <Gift className="h-6 w-6 text-green-600" />
      </div>

      {/* Icon */}
      <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
        <Award className="h-10 w-10 text-white" />
      </div>

      {/* Title */}
      <h3 className="text-xl font-bold text-center text-neutral-900 dark:text-neutral-50 mb-2">
        {cert.title || `${cert.type} Certificate`}
      </h3>
      <p className="text-sm text-center text-neutral-600 dark:text-neutral-400 mb-6">
        {cert.description || 'You\'ve completed all requirements!'}
      </p>

      {/* Requirements Met */}
      <div className="bg-white/50 dark:bg-neutral-800/50 rounded-xl p-4 mb-6">
        <div className="flex items-center gap-2 text-green-700 dark:text-green-400 mb-2">
          <CheckCircle className="h-4 w-4" />
          <span className="text-sm font-medium">All Requirements Met</span>
        </div>
        <ul className="text-xs text-neutral-600 dark:text-neutral-400 space-y-1 ml-6">
          <li>• Quizzes: {cert.requirements?.quizzes || 10} ✓</li>
          <li>• Avg Score: {cert.requirements?.avgScore || 75}% ✓</li>
          <li>• Topics: {cert.requirements?.topics || 5} ✓</li>
        </ul>
      </div>

      {/* Generate Button */}
      <button
        onClick={() => onGenerate(cert.type)}
        disabled={generating}
        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:from-neutral-400 disabled:to-neutral-500 text-white py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {generating ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Generating...
          </>
        ) : (
          <>
            <Sparkles className="h-5 w-5" />
            Generate Certificate
          </>
        )}
      </button>
    </div>
  )
}

// Certificate Card Component
function CertificateCard({ certificate, onView, onDownload, onShare }) {
  const getCertColor = () => {
    switch (certificate.certificateType?.toLowerCase()) {
      case 'mastery':
        return 'from-yellow-400 to-orange-500'
      case 'completion':
        return 'from-blue-400 to-cyan-500'
      case 'excellence':
        return 'from-purple-400 to-pink-500'
      default:
        return 'from-primary-400 to-accent-500'
    }
  }

  return (
    <div className="group bg-white dark:bg-neutral-800 rounded-2xl shadow-lg hover:shadow-2xl transition-all p-6 border border-neutral-200 dark:border-neutral-700">
      {/* Certificate Preview */}
      <div className={`bg-gradient-to-br ${getCertColor()} rounded-xl p-6 mb-4 text-white shadow-xl relative overflow-hidden`}>
        {/* Decorative Elements */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full -ml-12 -mb-12"></div>
        
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-4">
            <Award className="h-12 w-12" />
            <Star className="h-8 w-8" />
          </div>
          <h3 className="text-xl font-bold mb-2">
            {certificate.certificateType || 'Achievement'} Certificate
          </h3>
          <p className="text-sm opacity-90">
            {certificate.topic || 'Student Skill Enhancer'}
          </p>
          <div className="mt-4 pt-4 border-t border-white/20">
            <p className="text-xs opacity-75">Awarded to</p>
            <p className="font-bold">{certificate.studentName || 'Student'}</p>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="mb-4">
        <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400 mb-2">
          <Calendar className="h-4 w-4" />
          {new Date(certificate.issuedDate || Date.now()).toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric'
          })}
        </div>
        {certificate.credentialId && (
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            ID: {certificate.credentialId}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onView(certificate)}
          className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-lg font-medium transition-all flex items-center justify-center gap-2"
        >
          <ExternalLink className="h-4 w-4" />
          View
        </button>
        <button
          onClick={() => onDownload(certificate.certificateId)}
          className="px-4 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 py-2.5 rounded-lg transition-all"
        >
          <Download className="h-4 w-4" />
        </button>
        <button
          onClick={() => onShare(certificate)}
          className="px-4 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 py-2.5 rounded-lg transition-all"
        >
          <Share2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// Certificate Modal Component
function CertificateModal({ certificate, onClose, onDownload, onShare }) {
  const getCertColor = () => {
    switch (certificate.certificateType?.toLowerCase()) {
      case 'mastery':
        return 'from-yellow-400 to-orange-500'
      case 'completion':
        return 'from-blue-400 to-cyan-500'
      case 'excellence':
        return 'from-purple-400 to-pink-500'
      default:
        return 'from-primary-400 to-accent-500'
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Certificate Display */}
        <div className={`bg-gradient-to-br ${getCertColor()} p-12 rounded-t-2xl text-white relative overflow-hidden`}>
          {/* Decorative Border */}
          <div className="absolute inset-4 border-4 border-white/30 rounded-xl"></div>
          <div className="absolute inset-6 border-2 border-white/20 rounded-lg"></div>
          
          {/* Content */}
          <div className="relative z-10 text-center">
            <Award className="h-20 w-20 mx-auto mb-6" />
            <h2 className="text-4xl font-bold mb-4">
              Certificate of {certificate.certificateType || 'Achievement'}
            </h2>
            <p className="text-xl opacity-90 mb-8">This is to certify that</p>
            <p className="text-5xl font-bold mb-8">{certificate.studentName || 'Student'}</p>
            <p className="text-xl opacity-90 mb-4">has successfully completed</p>
            <p className="text-3xl font-bold mb-8">{certificate.topic || 'Student Skill Enhancer Program'}</p>
            
            <div className="flex items-center justify-center gap-12 pt-8 border-t border-white/30">
              <div>
                <p className="text-sm opacity-75 mb-1">Date Issued</p>
                <p className="font-bold">
                  {new Date(certificate.issuedDate || Date.now()).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm opacity-75 mb-1">Credential ID</p>
                <p className="font-mono text-sm">{certificate.credentialId || 'N/A'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="p-6">
          <div className="flex gap-3">
            <button
              onClick={onDownload}
              className="flex-1 bg-gradient-to-r from-primary-600 to-accent-600 hover:from-primary-700 hover:to-accent-700 text-white py-3 rounded-xl font-medium shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
            >
              <Download className="h-5 w-5" />
              Download PDF
            </button>
            <button
              onClick={onShare}
              className="flex-1 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 py-3 rounded-xl font-medium transition-all flex items-center justify-center gap-2"
            >
              <Share2 className="h-5 w-5" />
              Share
            </button>
            <button
              onClick={onClose}
              className="px-6 bg-neutral-200 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-50 py-3 rounded-xl font-medium transition-all"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}