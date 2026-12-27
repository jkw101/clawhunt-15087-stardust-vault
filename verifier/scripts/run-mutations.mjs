import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const verifierDir = path.resolve(__dirname, '..');
const solutionDir = path.resolve(verifierDir, '../solution');
const vitestBin = path.resolve(verifierDir, 'node_modules/vitest/vitest.mjs');

const MUTANTS = [
  {
    id: 'M1',
    name: 'remove_coyote_frames',
    description: 'Zero out coyote time frames when leaving ground so 100ms ledge grace jump fails',
    file: 'platformPhysics.ts',
    apply(src) {
      const anchor = 'player.coyoteLeft = PHYSICS_CONFIG.coyoteFrames;';
      if (!src.includes(anchor)) {
        throw new Error(`M1 anchor not found: ${anchor}`);
      }
      return src.replace(anchor, 'player.coyoteLeft = 0; /* MUTANT_M1 */');
    },
  },
  {
    id: 'M2',
    name: 'infinite_air_dash',
    description: 'Bypass air-dash single-charge gate allowing unlimited mid-air dashes without ground/crystal',
    file: 'platformPhysics.ts',
    apply(src) {
      const anchor = 'player.dashCharges <= 0';
      if (!src.includes(anchor)) {
        throw new Error(`M2 anchor not found: ${anchor}`);
      }
      return src.replace(anchor, 'false /* MUTANT_M2 */');
    },
  },
  {
    id: 'M3',
    name: 'ignore_spike_death',
    description: 'Disable lethal spike hazard collision detection allowing invulnerable spike traversal',
    file: 'platformPhysics.ts',
    apply(src) {
      const anchor = 'checkSpikeDeath(player, stage.spikes)';
      if (!src.includes(anchor)) {
        throw new Error(`M3 anchor not found: ${anchor}`);
      }
      return src.replace(anchor, 'false /* MUTANT_M3 */');
    },
  },
  {
    id: 'M4',
    name: 'drop_moving_platform_carry',
    description: 'Omit moving-platform (deltaX, deltaY) velocity carry so standing riders slide off into void',
    file: 'platformPhysics.ts',
    apply(src) {
      const anchor = 'applyMovingPlatformCarry(player, movingPlatforms, solidRects);';
      if (!src.includes(anchor)) {
        throw new Error(`M4 anchor not found: ${anchor}`);
      }
      return src.replace(anchor, '/* MUTANT_M4 */');
    },
  },
];

let caughtCount = 0;
const summaryRows = [];

console.log('=== Stardust Vault Anti-Cheat Negative Mutation Suite (4 Mutants) ===\n');

for (const mutant of MUTANTS) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `stardust-mutant-${mutant.id}-`));
  const tmpJson = path.join(tmpDir, 'vitest.json');
  const tmpSolution = path.join(tmpDir, 'solution');

  try {
    fs.cpSync(path.join(solutionDir, 'assets'), path.join(tmpSolution, 'assets'), { recursive: true });
    fs.cpSync(path.join(solutionDir, 'src/core'), path.join(tmpSolution, 'src/core'), { recursive: true });

    const targetCoreDir = path.join(tmpSolution, 'src/core');
    const targetFile = path.join(targetCoreDir, mutant.file);
    const original = fs.readFileSync(targetFile, 'utf8');
    const mutated = mutant.apply(original);
    if (mutated === original) {
      throw new Error(`Mutant ${mutant.id} produced no source change.`);
    }
    fs.writeFileSync(targetFile, mutated, 'utf8');

    const res = spawnSync(
      process.execPath,
      [vitestBin, 'run', '--reporter=json', `--outputFile=${tmpJson}`],
      {
        cwd: verifierDir,
        stdio: 'pipe',
        env: {
          ...process.env,
          CI: '1',
          STARDUST_TARGET_CORE_DIR: targetCoreDir,
        },
      }
    );

    const failedIds = [];
    if (fs.existsSync(tmpJson)) {
      const parsed = JSON.parse(fs.readFileSync(tmpJson, 'utf8'));
      for (const suite of parsed.testResults || []) {
        for (const a of suite.assertionResults || []) {
          if (a.status === 'failed') {
            const m = (a.title || '').match(/\b(T-\d{2})\b/);
            failedIds.push(m ? m[1] : a.title);
          }
        }
      }
    }

    const caught = res.status !== 0 && failedIds.length > 0;
    if (caught) {
      caughtCount += 1;
      console.log(
        `[PASS] ${mutant.id} (${mutant.name}): CAUGHT by [${failedIds.join(', ')}] — ${mutant.description}`
      );
    } else {
      console.error(
        `[FAIL] ${mutant.id} (${mutant.name}): SURVIVED! Anti-cheat test gap detected.`
      );
    }
    summaryRows.push({
      id: mutant.id,
      name: mutant.name,
      description: mutant.description,
      caught,
      caught_by: failedIds,
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const mutationsReport = {
  total_mutants: MUTANTS.length,
  caught_mutants: caughtCount,
  passed: caughtCount === MUTANTS.length,
  mutants: summaryRows,
};
const reportPath = path.resolve(verifierDir, 'mutations-report.json');
fs.writeFileSync(reportPath, JSON.stringify(mutationsReport, null, 2) + '\n', 'utf8');

console.log(
  `\n[mutations] Summary: ${caughtCount}/${MUTANTS.length} anti-cheat mutants caught. Wrote verifier/mutations-report.json`
);
if (caughtCount !== MUTANTS.length) {
  process.exit(1);
}
process.exit(0);
