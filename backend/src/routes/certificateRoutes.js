const express = require('express');
const router = express.Router();
const { appendRow, readRange, updateRow } = require('../services/googleSheets');
const { getGeminiResponse } = require('../services/gemini');

// Get student's certificates
router.get('/student/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    console.log('📜 Fetching certificates for:', studentId);
    
    const certificates = await readRange('Certificates!A2:G');
    
    const studentCerts = certificates
      .filter(row => row[1] === studentId)
      .map(row => ({
        certificateId: row[0],
        certificateType: row[2],
        title: row[3],
        description: row[4],
        dateEarned: row[5],
        verificationCode: row[6]
      }));
    
    res.json({
      ok: true,
      certificates: studentCerts
    });
  } catch (err) {
    console.error('❌ Error fetching certificates:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Award certificate
router.post('/award', async (req, res) => {
  try {
    const { studentId, certificateType, title, description } = req.body;
    
    if (!studentId || !certificateType || !title) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields'
      });
    }
    
    const certificateId = `cert_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    const verificationCode = `${certificateType.substring(0, 2).toUpperCase()}-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    await appendRow('Certificates', [
      certificateId,
      studentId,
      certificateType,
      title,
      description || '',
      today,
      verificationCode
    ]);
    
    console.log('✅ Certificate awarded:', certificateId);
    
    res.json({
      ok: true,
      certificateId,
      verificationCode,
      message: 'Certificate awarded successfully'
    });
  } catch (err) {
    console.error('❌ Error awarding certificate:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Verify certificate
router.get('/verify/:verificationCode', async (req, res) => {
  try {
    const { verificationCode } = req.params;
    
    const certificates = await readRange('Certificates!A2:G');
    
    const cert = certificates.find(row => row[6] === verificationCode);
    
    if (!cert) {
      return res.status(404).json({
        ok: false,
        error: 'Certificate not found'
      });
    }
    
    res.json({
      ok: true,
      certificate: {
        certificateId: cert[0],
        studentId: cert[1],
        certificateType: cert[2],
        title: cert[3],
        description: cert[4],
        dateEarned: cert[5],
        verificationCode: cert[6],
        verified: true
      }
    });
  } catch (err) {
    console.error('❌ Error verifying certificate:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Generate progress report
router.post('/report/generate', async (req, res) => {
  try {
    const { studentId, period } = req.body;
    
    if (!studentId) {
      return res.status(400).json({
        ok: false,
        error: 'studentId is required'
      });
    }
    
    console.log(`📊 Generating ${period || 'weekly'} report for:`, studentId);
    
    // Fetch student data
    const [quizHistory, learningPaths, gamification, assessments] = await Promise.all([
      readRange('QuizHistory!A2:H'),
      readRange('LearningPaths!A2:F'),
      readRange('Gamification!A2:I'),
      readRange('Assessments!A2:G')
    ]);
    
    // Filter student data
    const studentQuizzes = quizHistory.filter(row => row[1] === studentId);
    const studentPaths = learningPaths.filter(row => row[1] === studentId);
    const studentGamification = gamification.find(row => row[0] === studentId);
    const studentAssessments = assessments.filter(row => row[1] === studentId);
    
    // Calculate statistics
    const totalQuizzes = studentQuizzes.length;
    const completedTopics = new Set(studentPaths.filter(row => row[5] === 'completed').map(row => row[2])).size;
    const totalXP = studentGamification ? parseInt(studentGamification[1]) : 0;
    const currentLevel = studentGamification ? parseInt(studentGamification[2]) : 1;
    
    const avgScore = studentQuizzes.length > 0
      ? studentQuizzes.reduce((sum, quiz) => {
          const score = parseInt(quiz[4]) || 0;
          const total = JSON.parse(quiz[7] || '[]').length;
          return sum + (total > 0 ? (score / total) * 100 : 0);
        }, 0) / studentQuizzes.length
      : 0;
    
    // Get recent activity (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const recentQuizzes = studentQuizzes.filter(row => {
      const quizDate = new Date(row[2]);
      return quizDate >= weekAgo;
    });
    
    // Prepare data for AI analysis
    const reportData = {
      totalQuizzes,
      recentQuizzes: recentQuizzes.length,
      completedTopics,
      avgScore: Math.round(avgScore),
      totalXP,
      currentLevel,
      activeTopics: [...new Set(studentPaths.map(row => row[2]))],
      recentActivity: recentQuizzes.map(q => ({
        topic: q[3],
        score: q[4],
        date: q[2]
      }))
    };
    
    // Generate AI insights
    const prompt = `Analyze this student's learning progress and provide insights:

Statistics:
- Total Quizzes: ${totalQuizzes}
- Recent Quizzes (7 days): ${recentQuizzes.length}
- Completed Topics: ${completedTopics}
- Average Score: ${Math.round(avgScore)}%
- Total XP: ${totalXP}
- Current Level: ${currentLevel}
- Active Topics: ${reportData.activeTopics.join(', ')}

Provide a JSON response with:
{
  "summary": "Brief overview of progress (2-3 sentences)",
  "strengths": ["strength1", "strength2", "strength3"],
  "areasForImprovement": ["area1", "area2"],
  "recommendations": ["recommendation1", "recommendation2", "recommendation3"],
  "nextMilestone": "Next achievement to work towards",
  "motivationalMessage": "Encouraging message"
}`;

    const aiResponse = await getGeminiResponse(prompt);
    
    let insights;
    try {
      let cleaned = aiResponse.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      insights = JSON.parse(cleaned);
    } catch (err) {
      console.error('Failed to parse AI insights:', err);
      insights = {
        summary: 'Keep up the great work!',
        strengths: ['Consistent practice'],
        areasForImprovement: ['Continue learning'],
        recommendations: ['Practice daily'],
        nextMilestone: 'Complete more quizzes',
        motivationalMessage: 'You\'re doing great!'
      };
    }
    
    // Save report
    const reportId = `rpt_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    
    await appendRow('ProgressReports', [
      reportId,
      studentId,
      period || 'weekly',
      `${new Date().getFullYear()}-W${Math.ceil((new Date().getDate()) / 7)}`,
      JSON.stringify(reportData),
      JSON.stringify(insights),
      JSON.stringify(insights.recommendations),
      today
    ]);
    
    console.log('✅ Report generated:', reportId);
    
    res.json({
      ok: true,
      reportId,
      data: reportData,
      insights,
      message: 'Progress report generated successfully'
    });
  } catch (err) {
    console.error('❌ Error generating report:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Get student's progress reports
router.get('/reports/:studentId', async (req, res) => {
  try {
    const { studentId } = req.params;
    
    const reports = await readRange('ProgressReports!A2:H');
    
    const studentReports = reports
      .filter(row => row[1] === studentId)
      .map(row => ({
        reportId: row[0],
        reportType: row[2],
        period: row[3],
        data: JSON.parse(row[4] || '{}'),
        insights: JSON.parse(row[5] || '{}'),
        recommendations: JSON.parse(row[6] || '[]'),
        generatedDate: row[7]
      }))
      .sort((a, b) => new Date(b.generatedDate) - new Date(a.generatedDate));
    
    res.json({
      ok: true,
      reports: studentReports
    });
  } catch (err) {
    console.error('❌ Error fetching reports:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Check and award milestone certificates
router.post('/check-milestones', async (req, res) => {
  try {
    const { studentId } = req.body;
    
    if (!studentId) {
      return res.status(400).json({
        ok: false,
        error: 'studentId is required'
      });
    }
    
    console.log('🏆 Checking milestones for:', studentId);
    
    // Fetch student data
    const [quizHistory, learningPaths, gamification, certificates] = await Promise.all([
      readRange('QuizHistory!A2:H'),
      readRange('LearningPaths!A2:F'),
      readRange('Gamification!A2:I'),
      readRange('Certificates!A2:G')
    ]);
    
    const studentQuizzes = quizHistory.filter(row => row[1] === studentId);
    const studentPaths = learningPaths.filter(row => row[1] === studentId);
    const studentGamification = gamification.find(row => row[0] === studentId);
    const existingCerts = certificates.filter(row => row[1] === studentId);
    
    const newCertificates = [];
    
    // Check milestones
    const completedTopics = new Set(studentPaths.filter(row => row[5] === 'completed').map(row => row[2]));
    const totalXP = studentGamification ? parseInt(studentGamification[1]) : 0;
    const currentLevel = studentGamification ? parseInt(studentGamification[2]) : 1;
    
    // Milestone 1: First Quiz Completion
    if (studentQuizzes.length >= 1 && !existingCerts.find(c => c[2] === 'first_quiz')) {
      const certId = await awardCertificate(studentId, 'first_quiz', 'First Steps', 'Completed your first quiz!');
      newCertificates.push(certId);
    }
    
    // Milestone 2: 10 Quizzes
    if (studentQuizzes.length >= 10 && !existingCerts.find(c => c[2] === 'quiz_master_10')) {
      const certId = await awardCertificate(studentId, 'quiz_master_10', 'Quiz Enthusiast', 'Completed 10 quizzes');
      newCertificates.push(certId);
    }
    
    // Milestone 3: Complete a Topic
    if (completedTopics.size >= 1 && !existingCerts.find(c => c[2] === 'topic_complete')) {
      const certId = await awardCertificate(studentId, 'topic_complete', 'Topic Master', `Mastered ${[...completedTopics][0]}`);
      newCertificates.push(certId);
    }
    
    // Milestone 4: Reach Level 5
    if (currentLevel >= 5 && !existingCerts.find(c => c[2] === 'level_5')) {
      const certId = await awardCertificate(studentId, 'level_5', 'Rising Star', 'Reached Level 5');
      newCertificates.push(certId);
    }
    
    // Milestone 5: 1000 XP
    if (totalXP >= 1000 && !existingCerts.find(c => c[2] === 'xp_1000')) {
      const certId = await awardCertificate(studentId, 'xp_1000', 'XP Collector', 'Earned 1000 XP');
      newCertificates.push(certId);
    }
    
    res.json({
      ok: true,
      newCertificates,
      message: newCertificates.length > 0 ? `${newCertificates.length} new certificate(s) earned!` : 'No new milestones reached'
    });
  } catch (err) {
    console.error('❌ Error checking milestones:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Helper function to award certificate
async function awardCertificate(studentId, type, title, description) {
  const certificateId = `cert_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
  const today = new Date().toISOString().split('T')[0];
  const verificationCode = `${type.substring(0, 2).toUpperCase()}-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  
  await appendRow('Certificates', [
    certificateId,
    studentId,
    type,
    title,
    description,
    today,
    verificationCode
  ]);
  
  return certificateId;
}

module.exports = router;