import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function runCmd(cmd, args, opts = {}) {
  return spawnSync(cmd, args, {
    cwd: rootDir,
    encoding: 'utf8',
    timeout: opts.timeout || 120000,
    env: { ...process.env, ...(opts.env || {}) },
  });
}

async function probeBackend(urlStr) {
  const start = Date.now();
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlStr);
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        parsed,
        { method: 'GET', rejectUnauthorized: false, timeout: 4000 },
        (res) => {
          let body = '';
          res.on('data', (chunk) => { body += chunk; });
          res.on('end', () => {
            resolve({
              url: urlStr,
              reachable: true,
              status: res.statusCode,
              durationMs: Date.now() - start,
              bodyPreview: body.slice(0, 200),
            });
          });
        }
      );
      req.on('timeout', () => {
        req.destroy(new Error('ETIMEDOUT'));
      });
      req.on('error', (err) => {
        resolve({
          url: urlStr,
          reachable: false,
          errorCode: err.code || err.message,
          durationMs: Date.now() - start,
        });
      });
      req.end();
    } catch (err) {
      resolve({
        url: urlStr,
        reachable: false,
        errorCode: err.message,
        durationMs: Date.now() - start,
      });
    }
  });
}

async function waitForServer(urlStr, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await probeBackend(urlStr);
    if (res.reachable) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for server at ${urlStr}`);
}

function runPlaywrightSuite(sessionName, openUrl, scriptRelPath) {
  try {
    const openRes = runCmd('playwright-cli', [`-s=${sessionName}`, 'open', '--browser=chromium', openUrl], {
      timeout: 30000,
    });
    if (openRes.status !== 0) {
      throw new Error(`playwright-cli open failed: ${openRes.stderr || openRes.stdout}`);
    }

    const execRes = runCmd('playwright-cli', [`-s=${sessionName}`, 'run-code', `--filename=${scriptRelPath}`], {
      timeout: 90000,
    });

    const out = execRes.stdout || '';
    if (execRes.status !== 0 || !out.includes('### Result')) {
      throw new Error(`playwright-cli run-code failed (exit=${execRes.status}):\n${out}\n${execRes.stderr}`);
    }

    const jsonPart = out.split('### Result')[1].split('### Ran Playwright code')[0].trim();
    return JSON.parse(jsonPart);
  } finally {
    runCmd('playwright-cli', [`-s=${sessionName}`, 'close'], { timeout: 10000 });
  }
}

async function main() {
  const startedAt = new Date().toISOString();
  const report = {
    startedAt,
    backendProbe: null,
    unitTests: null,
    e2eSuites: [],
    summary: {
      totalSuites: 0,
      passedSuites: 0,
      totalAssertions: 0,
      passedAssertions: 0,
      anomalies: [],
    },
  };

  console.log('1) Running unit tests (npm test)...');
  const unitRes = runCmd('npm', ['test'], { timeout: 60000 });
  report.unitTests = {
    passed: unitRes.status === 0,
    exitCode: unitRes.status,
    outputTail: (unitRes.stdout || '').split('\n').slice(-10).join('\n'),
  };
  console.log(`   Unit tests: ${report.unitTests.passed ? 'PASSED' : 'FAILED'}`);

  console.log('2) Probing configured real backend...');
  const apiBase = process.env.VITE_API_BASE_URL || 'https://localhost:7111/api';
  report.backendProbe = await probeBackend(`${apiBase.replace(/\/$/, '')}/AdminAuth/Me`);
  console.log('   Backend probe:', JSON.stringify(report.backendProbe));

  console.log('3) Running Real-API Mode E2E suites against http://localhost:3000...');
  const realSuites = [
    { session: 'e2e-01', url: 'http://localhost:3000/login', file: 'End-To-End/tests/01-auth-routing-rbac.js' },
    { session: 'e2e-02', url: 'http://localhost:3000/login', file: 'End-To-End/tests/02-user-directory-real.js' },
    { session: 'e2e-03', url: 'http://localhost:3000/login', file: 'End-To-End/tests/03-bookings-real.js' },
    { session: 'e2e-04', url: 'http://localhost:3000/login', file: 'End-To-End/tests/04-parking-spaces-real.js' },
  ];

  for (const s of realSuites) {
    console.log(`   -> Running ${s.file}...`);
    try {
      const result = runPlaywrightSuite(s.session, s.url, s.file);
      report.e2eSuites.push(result);
      console.log(`      PASSED (${result.assertionCount} assertions, ${result.anomalies.length} anomalies)`);
    } catch (err) {
      console.error(`      FAILED: ${err.message}`);
      report.e2eSuites.push({
        suite: path.basename(s.file, '.js'),
        passed: false,
        error: err.message,
        assertions: [],
        anomalies: [],
      });
    }
  }

  console.log('4) Starting temporary Mock-Mode Vite server on port 3001 (VITE_USE_MOCKS=true)...');
  const mockServer = spawn('npx', ['vite', '--port', '3001', '--strictPort'], {
    cwd: rootDir,
    env: { ...process.env, VITE_USE_MOCKS: 'true', DISABLE_HMR: 'true' },
    stdio: 'pipe',
  });

  try {
    await waitForServer('http://localhost:3001', 25000);
    console.log('   -> Running End-To-End/tests/05-mock-modules-full.js...');
    try {
      const result = runPlaywrightSuite('e2e-05', 'http://localhost:3001/overview', 'End-To-End/tests/05-mock-modules-full.js');
      report.e2eSuites.push(result);
      console.log(`      PASSED (${result.assertionCount} assertions, ${result.anomalies.length} anomalies)`);
    } catch (err) {
      console.error(`      FAILED: ${err.message}`);
      report.e2eSuites.push({
        suite: '05-mock-modules-full',
        passed: false,
        error: err.message,
        assertions: [],
        anomalies: [],
      });
    }
  } finally {
    mockServer.kill('SIGTERM');
    runCmd('playwright-cli', ['kill-all'], { timeout: 10000 });
  }

  report.finishedAt = new Date().toISOString();
  report.summary.totalSuites = report.e2eSuites.length;
  report.summary.passedSuites = report.e2eSuites.filter((s) => s.passed).length;
  for (const s of report.e2eSuites) {
    report.summary.totalAssertions += (s.assertions || []).length;
    report.summary.passedAssertions += (s.assertions || []).filter((a) => a.passed).length;
    for (const a of s.anomalies || []) {
      report.summary.anomalies.push({ suite: s.suite, message: a });
    }
  }

  const outPath = path.join(__dirname, 'e2e-results.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log('\n=== SUMMARY ===');
  console.log(JSON.stringify(report.summary, null, 2));
  console.log(`Results saved to ${outPath}`);

  if (!report.unitTests.passed || report.summary.passedSuites !== report.summary.totalSuites) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
