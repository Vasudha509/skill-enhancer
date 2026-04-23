const fs = require('fs');
const path = require('path');
const autocannon = require('autocannon');

const TARGET_URL = process.env.TARGET_URL || 'http://localhost:3001';
const HEALTH_URL = `${TARGET_URL.replace(/\/$/, '')}/health`;
const REPORT_PATH = path.join(__dirname, 'latest-performance-report.json');

const SCENARIOS = [
  {
    name: 'load',
    description: 'Moderate sustained load',
    options: { connections: 20, duration: 10, pipelining: 1 },
    thresholds: { avgLatencyMs: 180, p95LatencyMs: 320, transportErrors: 0 },
  },
  {
    name: 'spike',
    description: 'Short high-concurrency burst',
    options: { connections: 80, duration: 8, pipelining: 1 },
    thresholds: { avgLatencyMs: 320, p95LatencyMs: 550, transportErrors: 0 },
  },
  {
    name: 'soak',
    description: 'Longer low-intensity endurance run',
    options: { connections: 12, duration: 30, pipelining: 1 },
    thresholds: { avgLatencyMs: 220, p95LatencyMs: 400, transportErrors: 0 },
  },
];

async function probeHealth(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Health probe failed with status ${response.status}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}

function runAutocannon(url, options) {
  return new Promise((resolve, reject) => {
    autocannon({
      url,
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...options,
    }, (error, result) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(result);
    });
  });
}

function parseResult(result) {
  const latency = result.latency || {};
  const requests = result.requests || {};
  const throughput = result.throughput || {};

  return {
    requestCount: Number(result.requests?.total || 0),
    avgRequestsPerSec: Number(requests.average || 0),
    avgLatencyMs: Number(latency.average || 0),
    p95LatencyMs: Number(latency.p95 || latency['95'] || 0),
    p99LatencyMs: Number(latency.p99 || latency['99'] || 0),
    avgThroughputBytesPerSec: Number(throughput.average || 0),
    non2xx: Number(result.non2xx || 0),
    transportErrors: Number(result.errors || 0) + Number(result.timeouts || 0),
  };
}

function evaluateScenario(metrics, thresholds) {
  const checks = {
    avgLatencyMs: metrics.avgLatencyMs <= thresholds.avgLatencyMs,
    p95LatencyMs: metrics.p95LatencyMs <= thresholds.p95LatencyMs,
    transportErrors: metrics.transportErrors <= thresholds.transportErrors,
  };

  return {
    passed: Object.values(checks).every(Boolean),
    checks,
  };
}

async function main() {
  console.log(`Performance matrix target: ${TARGET_URL}`);
  console.log(`Health probe: ${HEALTH_URL}`);

  try {
    await probeHealth(HEALTH_URL);
  } catch (error) {
    console.error('Unable to run performance matrix. Start backend first.');
    console.error(`Reason: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const startedAt = new Date().toISOString();
  const results = [];

  for (const scenario of SCENARIOS) {
    console.log(`Running ${scenario.name}: ${scenario.description}`);
    const raw = await runAutocannon(HEALTH_URL, scenario.options);
    const metrics = parseResult(raw);
    const evaluation = evaluateScenario(metrics, scenario.thresholds);

    results.push({
      name: scenario.name,
      description: scenario.description,
      options: scenario.options,
      thresholds: scenario.thresholds,
      metrics,
      evaluation,
    });

    console.log(
      `  avg=${metrics.avgLatencyMs.toFixed(2)}ms p95=${metrics.p95LatencyMs.toFixed(2)}ms req/s=${metrics.avgRequestsPerSec.toFixed(2)} transportErrors=${metrics.transportErrors} non2xx=${metrics.non2xx} => ${evaluation.passed ? 'PASS' : 'FAIL'}`
    );
  }

  const endedAt = new Date().toISOString();
  const allPassed = results.every((scenario) => scenario.evaluation.passed);

  const report = {
    targetUrl: TARGET_URL,
    healthUrl: HEALTH_URL,
    startedAt,
    endedAt,
    passed: allPassed,
    note: 'non2xx values are reported for visibility and can include rate-limit responses; pass/fail focuses on latency and transport errors.',
    scenarios: results,
  };

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`Performance report written: ${REPORT_PATH}`);

  if (!allPassed) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Performance matrix failed:', error.message);
  process.exitCode = 1;
});
