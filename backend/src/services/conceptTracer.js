/**
 * Concept Mastery Tracer — AI Transformation Phase 2
 * 
 * Implements simplified Bayesian Knowledge Tracing (BKT) for per-concept mastery.
 * After each quiz question response, updates the probability that a student
 * has mastered a specific concept.
 * 
 * BKT Model:
 *   P(L_n) = P(L_{n-1}|obs) + (1 - P(L_{n-1}|obs)) * P(T)
 * Where:
 *   P(L) = probability of mastery
 *   P(T) = probability of learning on this attempt
 *   P(G) = probability of guessing correctly without mastery
 *   P(S) = probability of slipping (error despite mastery)
 */

const ConceptMastery = require('../models/ConceptMastery');

/**
 * Default BKT parameters — can be tuned per topic/concept later
 */
const DEFAULT_PARAMS = {
  pInit: 0.1,     // Initial probability of mastery
  pTransit: 0.1,  // Probability of learning on each attempt
  pGuess: 0.25,   // Probability of correct guess (1/4 for MCQ)
  pSlip: 0.1,     // Probability of careless error
};

/**
 * Update mastery estimate after a student answers a question
 * 
 * @param {string} studentId 
 * @param {string} topic - Main topic (e.g., "JavaScript")
 * @param {string} concept - Specific concept (e.g., "closures", "promises")
 * @param {boolean} isCorrect - Whether the answer was correct
 * @param {string|null} selectedWrongAnswer - The wrong answer text (for misconception tracking)
 * @returns {Object} Updated mastery state
 */
async function updateMastery(studentId, topic, concept, isCorrect, selectedWrongAnswer = null) {
  try {
    let mastery = await ConceptMastery.findOne({ studentId, topic, concept });
    
    if (!mastery) {
      mastery = new ConceptMastery({
        studentId,
        topic,
        concept,
        pMastered: DEFAULT_PARAMS.pInit,
        pTransit: DEFAULT_PARAMS.pTransit,
        pGuess: DEFAULT_PARAMS.pGuess,
        pSlip: DEFAULT_PARAMS.pSlip,
        totalAttempts: 0,
        correctAttempts: 0,
        attemptHistory: [],
        commonErrors: [],
        misconceptions: [],
      });
    }

    // ─── BKT Update ───────────────────────────────────────────
    const pL = mastery.pMastered;
    const pT = mastery.pTransit;
    const pG = mastery.pGuess;
    const pS = mastery.pSlip;

    // Step 1: Posterior — P(L|observation)
    let pLGivenObs;
    if (isCorrect) {
      // P(L|correct) = P(L)(1-P(S)) / [P(L)(1-P(S)) + (1-P(L))P(G)]
      const numerator = pL * (1 - pS);
      const denominator = numerator + (1 - pL) * pG;
      pLGivenObs = denominator > 0 ? numerator / denominator : pL;
    } else {
      // P(L|incorrect) = P(L)P(S) / [P(L)P(S) + (1-P(L))(1-P(G))]
      const numerator = pL * pS;
      const denominator = numerator + (1 - pL) * (1 - pG);
      pLGivenObs = denominator > 0 ? numerator / denominator : pL;
    }

    // Step 2: Prediction — P(L_n) = P(L|obs) + (1 - P(L|obs)) * P(T)
    const pLNew = pLGivenObs + (1 - pLGivenObs) * pT;

    // ─── Update Record ────────────────────────────────────────
    mastery.pMastered = Math.max(0, Math.min(1, pLNew));
    mastery.totalAttempts += 1;
    if (isCorrect) mastery.correctAttempts += 1;
    mastery.lastAttemptDate = new Date();

    // Keep last 20 attempts
    mastery.attemptHistory.push({ correct: isCorrect, date: new Date() });
    if (mastery.attemptHistory.length > 20) {
      mastery.attemptHistory = mastery.attemptHistory.slice(-20);
    }

    // Calculate recent accuracy (last 5)
    const recent5 = mastery.attemptHistory.slice(-5);
    mastery.recentAccuracy = recent5.filter(a => a.correct).length / recent5.length;

    // Track wrong answers for misconception detection
    if (!isCorrect && selectedWrongAnswer) {
      mastery.commonErrors.push(selectedWrongAnswer);
      // Keep only last 10 errors
      if (mastery.commonErrors.length > 10) {
        mastery.commonErrors = mastery.commonErrors.slice(-10);
      }
    }

    await mastery.save();

    return {
      concept,
      pMastered: Math.round(mastery.pMastered * 100) / 100,
      totalAttempts: mastery.totalAttempts,
      recentAccuracy: Math.round(mastery.recentAccuracy * 100),
      isMastered: mastery.pMastered >= 0.8,
    };
  } catch (err) {
    console.error(`Error updating concept mastery [${topic}/${concept}]:`, err.message);
    return null;
  }
}

/**
 * Get all concept mastery for a student (optionally filtered by topic)
 */
async function getStudentMastery(studentId, topic = null) {
  try {
    const filter = { studentId };
    if (topic) filter.topic = topic;

    const masteryRecords = await ConceptMastery.find(filter)
      .sort({ pMastered: 1 })
      .lean();

    return masteryRecords.map(m => ({
      topic: m.topic,
      concept: m.concept,
      pMastered: Math.round(m.pMastered * 100) / 100,
      masteryPercent: Math.round(m.pMastered * 100),
      totalAttempts: m.totalAttempts,
      recentAccuracy: Math.round((m.recentAccuracy || 0) * 100),
      isMastered: m.pMastered >= 0.8,
      isWeak: m.pMastered < 0.4,
      commonErrors: m.commonErrors || [],
      misconceptions: m.misconceptions || [],
      lastAttemptDate: m.lastAttemptDate,
    }));
  } catch (err) {
    console.error('Error fetching student mastery:', err.message);
    return [];
  }
}

/**
 * Get weak concepts (BKT mastery < threshold) — replaces simple avg < 70% check
 */
async function getWeakConcepts(studentId, threshold = 0.4) {
  try {
    const weak = await ConceptMastery.find({
      studentId,
      pMastered: { $lt: threshold },
      totalAttempts: { $gte: 2 }, // Need at least 2 attempts to be meaningful
    })
      .sort({ pMastered: 1 })
      .lean();

    return weak.map(m => ({
      topic: m.topic,
      concept: m.concept,
      masteryPercent: Math.round(m.pMastered * 100),
      attempts: m.totalAttempts,
      recentAccuracy: Math.round((m.recentAccuracy || 0) * 100),
      commonErrors: m.commonErrors.slice(-3),
    }));
  } catch (err) {
    console.error('Error fetching weak concepts:', err.message);
    return [];
  }
}

/**
 * Extract concept from a quiz question using keyword analysis
 * Maps question text to a concept tag for BKT tracking
 */
function extractConcept(question, topic) {
  const q = (question || '').toLowerCase();
  
  const conceptMap = {
    Python: [
      { keywords: ['list', 'append', 'slice', 'index', 'array'], concept: 'lists' },
      { keywords: ['dict', 'dictionary', 'key', 'value', 'hash'], concept: 'dictionaries' },
      { keywords: ['function', 'def', 'return', 'parameter', 'argument'], concept: 'functions' },
      { keywords: ['class', 'self', 'object', 'inherit', 'method', 'oop'], concept: 'oop' },
      { keywords: ['loop', 'for', 'while', 'iterate', 'range'], concept: 'loops' },
      { keywords: ['if', 'else', 'elif', 'condition', 'boolean'], concept: 'conditionals' },
      { keywords: ['string', 'strip', 'split', 'join', 'format'], concept: 'strings' },
      { keywords: ['file', 'open', 'read', 'write', 'with'], concept: 'file_io' },
      { keywords: ['import', 'module', 'package', 'library'], concept: 'modules' },
      { keywords: ['try', 'except', 'exception', 'error', 'raise'], concept: 'exceptions' },
      { keywords: ['lambda', 'map', 'filter', 'comprehension'], concept: 'functional' },
      { keywords: ['decorator', '@', 'wrapper'], concept: 'decorators' },
      { keywords: ['tuple', 'immutable', 'set'], concept: 'data_types' },
    ],
    JavaScript: [
      { keywords: ['var', 'let', 'const', 'scope', 'hoisting'], concept: 'variables' },
      { keywords: ['function', 'arrow', '=>', 'callback'], concept: 'functions' },
      { keywords: ['promise', 'async', 'await', 'then', 'catch'], concept: 'async' },
      { keywords: ['array', 'push', 'pop', 'map', 'filter', 'reduce'], concept: 'arrays' },
      { keywords: ['object', 'property', 'json', 'key'], concept: 'objects' },
      { keywords: ['dom', 'document', 'element', 'event', 'listener'], concept: 'dom' },
      { keywords: ['class', 'constructor', 'prototype', 'this'], concept: 'oop' },
      { keywords: ['closure', 'scope', 'lexical'], concept: 'closures' },
      { keywords: ['spread', 'rest', 'destructur'], concept: 'es6_features' },
      { keywords: ['null', 'undefined', 'typeof', 'type'], concept: 'types' },
    ],
    React: [
      { keywords: ['useState', 'state', 'setState'], concept: 'state_management' },
      { keywords: ['useEffect', 'effect', 'lifecycle', 'mount'], concept: 'effects' },
      { keywords: ['component', 'functional', 'class component'], concept: 'components' },
      { keywords: ['props', 'property', 'parent', 'child'], concept: 'props' },
      { keywords: ['jsx', 'render', 'return'], concept: 'jsx' },
      { keywords: ['hook', 'useRef', 'useMemo', 'useCallback'], concept: 'hooks' },
      { keywords: ['context', 'useContext', 'provider', 'consumer'], concept: 'context' },
      { keywords: ['router', 'route', 'navigate', 'link'], concept: 'routing' },
      { keywords: ['virtual dom', 'reconciliation', 'diff'], concept: 'virtual_dom' },
      { keywords: ['key', 'list', 'map', 'conditional'], concept: 'rendering' },
      { keywords: ['memo', 'React.memo', 'performance'], concept: 'optimization' },
    ],
    'Data Structures': [
      { keywords: ['array', 'index', 'contiguous'], concept: 'arrays' },
      { keywords: ['linked list', 'node', 'pointer', 'next'], concept: 'linked_lists' },
      { keywords: ['stack', 'lifo', 'push', 'pop'], concept: 'stacks' },
      { keywords: ['queue', 'fifo', 'enqueue', 'dequeue'], concept: 'queues' },
      { keywords: ['tree', 'binary', 'bst', 'root', 'leaf'], concept: 'trees' },
      { keywords: ['graph', 'vertex', 'edge', 'node', 'adjacent'], concept: 'graphs' },
      { keywords: ['hash', 'table', 'map', 'collision'], concept: 'hash_tables' },
      { keywords: ['heap', 'priority', 'min-heap', 'max-heap'], concept: 'heaps' },
    ],
    Algorithms: [
      { keywords: ['sort', 'bubble', 'merge', 'quick', 'insertion'], concept: 'sorting' },
      { keywords: ['search', 'binary search', 'linear'], concept: 'searching' },
      { keywords: ['recursion', 'recursive', 'base case'], concept: 'recursion' },
      { keywords: ['dynamic programming', 'dp', 'memoiz', 'subproblem'], concept: 'dynamic_programming' },
      { keywords: ['big o', 'complexity', 'time', 'space', 'O('], concept: 'complexity' },
      { keywords: ['greedy', 'optimal', 'locally'], concept: 'greedy' },
      { keywords: ['bfs', 'breadth', 'dfs', 'depth'], concept: 'graph_traversal' },
      { keywords: ['divide', 'conquer'], concept: 'divide_and_conquer' },
    ],
  };

  // Find matching concept map for the topic
  const topicLower = (topic || '').toLowerCase();
  let concepts = null;
  for (const [key, value] of Object.entries(conceptMap)) {
    if (key.toLowerCase() === topicLower || topicLower.includes(key.toLowerCase())) {
      concepts = value;
      break;
    }
  }

  if (!concepts) return topic ? `${topic.toLowerCase()}_general` : 'general';

  // Find best matching concept
  let bestMatch = null;
  let bestScore = 0;
  for (const entry of concepts) {
    const score = entry.keywords.filter(kw => q.includes(kw)).length;
    if (score > bestScore) {
      bestScore = score;
      bestMatch = entry.concept;
    }
  }

  return bestMatch || `${topic.toLowerCase()}_general`;
}

/**
 * Batch update mastery for all questions in a completed quiz
 */
async function batchUpdateMastery(studentId, topic, questions, answers) {
  const results = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const userAnswer = answers[i];
    const isCorrect = userAnswer === q.correctAnswer;
    const concept = extractConcept(q.question, topic);
    const wrongAnswer = !isCorrect && q.options ? q.options[userAnswer] : null;
    
    const result = await updateMastery(studentId, topic, concept, isCorrect, wrongAnswer);
    if (result) results.push(result);
  }
  return results;
}

module.exports = {
  updateMastery,
  getStudentMastery,
  getWeakConcepts,
  extractConcept,
  batchUpdateMastery,
};
