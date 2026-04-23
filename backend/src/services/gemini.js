const axios = require('axios');

// ============================================================================
// MULTI-MODEL, MULTI-KEY GEMINI CLIENT
// ============================================================================
// Strategy: Try MULTIPLE Gemini models (each has its own quota) combined
// with MULTIPLE API keys. This makes quota exhaustion nearly impossible.
//
// If model A is rate-limited, model B still has full quota.
// 4 models × 3 keys = 12 independent quotas before any fallback needed.
// ============================================================================

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// Models in priority order (fastest/cheapest first)
// Each model has SEPARATE rate limits even on the same API key.
const MODELS = [
  'gemini-2.5-flash-lite',   // Newest, fastest free-tier model
  'gemini-2.5-flash',        // Very capable free-tier model
  'gemini-2.0-flash-lite',   // Original model
  'gemini-3-flash-preview',  // Preview - separate quota pool
];

// -- API KEY MANAGEMENT -----------------------------------------------------
function getApiKeys() {
  const keys = [
    process.env.GEMINI_API_KEY_1,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY,
  ].filter(Boolean);

  if (keys.length === 0) {
    throw new Error('No Gemini API key configured. Set GEMINI_API_KEY_1 in .env');
  }
  return [...new Set(keys)]; // deduplicate
}

let keyIndex = 0;

// -- PER-MODEL COOLDOWN TRACKER ---------------------------------------------
// When a model returns 429 for ALL keys, put that model on cooldown.
// Other models keep working independently.
const modelCooldowns = {};   // { modelName: timestampMs }
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

function isModelInCooldown(model) {
  const until = modelCooldowns[model];
  if (!until) return false;
  if (Date.now() >= until) {
    delete modelCooldowns[model];
    return false;
  }
  return true;
}

function setModelCooldown(model) {
  modelCooldowns[model] = Date.now() + COOLDOWN_MS;
  const secsLeft = Math.round(COOLDOWN_MS / 1000);
  console.warn(`[Gemini] Model "${model}" in cooldown for ${secsLeft}s`);
}

// -- GLOBAL COOLDOWN (all models exhausted) ---------------------------------
let globalCooldownUntil = 0;

function isGlobalCooldown() {
  return Date.now() < globalCooldownUntil;
}

function setGlobalCooldown() {
  globalCooldownUntil = Date.now() + COOLDOWN_MS;
  console.error(`[Gemini] ALL models exhausted. Global cooldown until ${new Date(globalCooldownUntil).toLocaleTimeString()}`);
}

// -- IN-MEMORY CACHE --------------------------------------------------------
const cache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getCached(prompt) {
  const entry = cache.get(prompt);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    cache.delete(prompt);
    return null;
  }
  return entry.value;
}

function setCache(prompt, value) {
  if (cache.size >= 500) {
    // Evict oldest entry
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(prompt, { value, ts: Date.now() });
}

// -- HELPERS ----------------------------------------------------------------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// -- MAIN FUNCTION ----------------------------------------------------------
async function getGeminiResponse(prompt, { useCache = true, maxTokens = 2048 } = {}) {
  // 1. Check cache
  if (useCache) {
    const cached = getCached(prompt);
    if (cached) {
      console.log('[Gemini] Cache hit - skipping API call');
      return cached;
    }
  }

  // 2. If ALL models are exhausted, fail fast
  if (isGlobalCooldown()) {
    const secsLeft = Math.ceil((globalCooldownUntil - Date.now()) / 1000);
    console.warn(`[Gemini] Global cooldown (${secsLeft}s left). Skipping to fallback.`);
    throw new Error('QUOTA_EXCEEDED: All AI models at limit. Using fallback content.');
  }

  const keys = getApiKeys();
  let lastError = null;
  let modelsInCooldown = 0;

  // 3. Try each model in priority order
  for (const model of MODELS) {
    // Skip models that are in cooldown
    if (isModelInCooldown(model)) {
      modelsInCooldown++;
      continue;
    }

    let allKeysQuotaHit = true;

    // Try each key with this model
    for (let ki = 0; ki < keys.length; ki++) {
      const apiKey = keys[(keyIndex + ki) % keys.length];
      const keyLabel = `key#${((keyIndex + ki) % keys.length) + 1}`;
      const url = `${GEMINI_API_BASE}/${model}:generateContent?key=${apiKey}`;

      try {
        const response = await axios.post(
          url,
          {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: maxTokens,
              topP: 0.95,
              topK: 40,
            },
          },
          {
            headers: { 'Content-Type': 'application/json' },
            timeout: 30000,
          }
        );

        if (!response.data?.candidates?.[0]?.content?.parts?.[0]?.text) {
          throw new Error('Invalid response structure from Gemini API');
        }

        const text = response.data.candidates[0].content.parts[0].text;
        console.log(`[Gemini] OK (${model}, ${keyLabel}, ${text.length} chars)`);

        // Advance key index for next call (load balancing)
        keyIndex = (keyIndex + ki + 1) % keys.length;

        if (useCache) setCache(prompt, text);
        return text;

      } catch (error) {
        const status = error.response?.status;
        const msg = error.response?.data?.error?.message || error.message;

        if (status === 429) {
          // Rate limited — this model's quota is hit
          console.warn(`[Gemini] 429 on ${model}/${keyLabel}. ${msg}`);
          lastError = new Error('QUOTA_EXCEEDED: API limit reached.');
          // Don't try more keys for this model — 429 is usually per-project per-model
          // But try one more key in case keys are from different projects
          if (ki >= 1) {
            // Already tried 2 keys and both 429 — cooldown this model
            setModelCooldown(model);
            break;
          }
          await sleep(200);
          continue;

        } else if (status === 403 || status === 401) {
          // Bad key — try next key, same model
          console.error(`[Gemini] Auth error on ${model}/${keyLabel}: ${status}`);
          lastError = new Error('API_KEY_INVALID');
          allKeysQuotaHit = false;
          continue;

        } else if (error.code === 'ECONNABORTED' || !error.response) {
          // Network/timeout — skip to next model
          console.error(`[Gemini] Network error on ${model}/${keyLabel}: ${error.message}`);
          lastError = new Error('Network error reaching Gemini API.');
          allKeysQuotaHit = false;
          await sleep(300);
          break;

        } else {
          // Unknown error
          console.error(`[Gemini] Error on ${model}/${keyLabel}: ${status} - ${msg}`);
          allKeysQuotaHit = false;
          lastError = new Error(`Gemini API error: ${status}`);
          break;
        }
      }
    }

    // If we broke out of the key loop without a 429 cooldown, move on
  }

  // 4. All models and keys failed
  if (modelsInCooldown >= MODELS.length) {
    // All models are in cooldown already - set global cooldown
    if (!isGlobalCooldown()) setGlobalCooldown();
  }

  console.error('[Gemini] All models/keys failed. Falling back.');
  throw lastError || new Error('QUOTA_EXCEEDED: All AI models exhausted.');
}

// -- STATUS FUNCTION (for health checks) ------------------------------------
function getGeminiStatus() {
  const keys = getApiKeys();
  const availableModels = MODELS.filter(m => !isModelInCooldown(m));
  return {
    totalModels: MODELS.length,
    availableModels: availableModels.length,
    totalKeys: keys.length,
    globalCooldown: isGlobalCooldown(),
    modelStatus: MODELS.map(m => ({
      model: m,
      available: !isModelInCooldown(m),
      cooldownUntil: modelCooldowns[m] ? new Date(modelCooldowns[m]).toISOString() : null,
    })),
    cacheSize: cache.size,
  };
}

module.exports = { getGeminiResponse, getGeminiStatus };
