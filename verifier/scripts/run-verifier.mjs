import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const verifierDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(verifierDir, '..');

function parseArgs(argv) {
  const opts = { target: 'solution', coreDir: null, writeReport: true };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--target' && argv[i + 1]) {
      opts.target = argv[++i];
    } else if (argv[i] === '--core-dir' && argv[i + 1]) {
      opts.coreDir = path.resolve(argv[++i]);
    } else if (argv[i] === '--no-report') {
      opts.writeReport = false;
    }
  }
  return opts;
}

const opts = parseArgs(process.argv);
const targetCoreDir =
  opts.coreDir ||
  (opts.target === 'starter'
    ? path.resolve(repoRoot, 'starter/src/core')
    : path.resolve(repoRoot, 'solution/src/core'));

const tmpJson = path.join(
  os.tmpdir(),
  `stardust-vault-vitest-${process.pid}-${Date.now()}.json`
);
const vitestBin = './node_modules/vitest/vitest.mjs';

function exitClean(code) {
  if (fs.existsSync(tmpJson)) {
    try {
      fs.unlinkSync(tmpJson);
    } catch {
      // ignore temp cleanup failure
    }
  }
  process.exit(code);
}

const result = spawnSync(
  process.execPath,
  [
    vitestBin,
    'run',
    '--reporter=verbose',
    '--reporter=json',
    `--outputFile=${tmpJson}`,
  ],
  {
    cwd: verifierDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      CI: '1',
      STARDUST_TARGET_CORE_DIR: targetCoreDir,
    },
  }
);

if (!fs.existsSync(tmpJson)) {
  console.error(`[verifier:${opts.target}] Vitest JSON report was not produced.`);
  exitClean(result.status || 1);
}

const raw = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
const assertions = [];
for (const suite of raw.testResults || []) {
  for (const a of suite.assertionResults || []) {
    const title = a.title || '';
    const idMatch = title.match(/\b(T-\d{2})\b/);
    const id = idMatch ? idMatch[1] : title;
    const category = title.includes('[Smoke]') ? 'smoke' : 'physics';
    assertions.push({ id, category, title, status: a.status });
  }
}

const total = assertions.length;
const passed = assertions.filter((t) => t.status === 'passed').length;
const failed = total - passed;
const smokeTotal = assertions.filter((t) => t.category === 'smoke').length;
const smokePassed = assertions.filter(
  (t) => t.category === 'smoke' && t.status === 'passed'
).length;
const physicsTotal = assertions.filter((t) => t.category === 'physics').length;
const physicsPassed = assertions.filter(
  (t) => t.category === 'physics' && t.status === 'passed'
).length;

const isPassed = (id) =>
  assertions.some((t) => t.id === id && t.status === 'passed');

const stageTestIds = ['T-14', 'T-15', 'T-16', 'T-17', 'T-18', 'T-19'];
const individualStagesCleared = stageTestIds.filter((id) => isPassed(id)).length;
const stagesCleared = isPassed('T-20') && individualStagesCleared === 6 ? 6 : individualStagesCleared;
const nanDetected = !(isPassed('T-02') && isPassed('T-03') && isPassed('T-20'));

const report = {
  total,
  passed,
  failed,
  smoke_total: smokeTotal,
  smoke_passed: smokePassed,
  physics_total: physicsTotal,
  physics_passed: physicsPassed,
  stages_cleared: stagesCleared,
  nan_detected: nanDetected,
  tests: assertions.map(({ id, category, status }) => ({ id, category, status })),
};

console.log(
  `\n[verifier:${opts.target}] Smoke: ${smokePassed}/${smokeTotal} PASS | Physics: ${physicsPassed}/${physicsTotal} PASS | Total: ${passed}/${total} PASS`
);

if (opts.target === 'solution' && opts.writeReport) {
  const reportPath = path.resolve(verifierDir, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(
    `[verifier:solution] Wrote verifier/report.json (stages_cleared=${report.stages_cleared}, nan_detected=${report.nan_detected})`
  );
}

if (opts.target === 'starter') {
  if (smokePassed !== 2 || physicsPassed !== 0 || total !== 22) {
    console.error(
      `[verifier:starter] Unexpected starter baseline counts (expected smoke 2/2, physics 0/20).`
    );
    exitClean(2);
  }
  exitClean(1);
}

if (passed === 22 && failed === 0 && stagesCleared === 6 && !nanDetected && result.status === 0) {
  exitClean(0);
}
exitClean(result.status || 1);
