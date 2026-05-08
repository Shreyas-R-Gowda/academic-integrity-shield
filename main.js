import 'dotenv/config';
import { parseArgs } from 'util';
import { watch } from 'fs';
import { ingestDirectory } from './src/ingest.js';
import { analyseAll } from './src/analyse.js';
import { scoreAll } from './src/score.js';
import {
  loadAllFingerprints,
  saveFingerprint,
  appendHistory,
  incrementFlagCount,
  getStudentHistory,
} from './src/memory.js';
import { generateReport } from './src/report.js';
import { deliverReport } from './src/deliver.js';

if (!process.env.GROQ_API_KEY) {
  console.error('[shield] ERROR: No API key found. Set GROQ_API_KEY in .env');
  process.exit(1);
}

const { values: args } = parseArgs({
  options: {
    'batch-dir': { type: 'string' },
    assignment: { type: 'string' },
    email: { type: 'string' },
    'no-email': { type: 'boolean', default: false },
    demo: { type: 'boolean', default: false },
    watch: { type: 'boolean', default: false },
  },
  strict: false,
});

const ASSIGNMENT_LABEL = args.assignment || process.env.ASSIGNMENT_LABEL || 'Assignment';
if (args.email) process.env.PROFESSOR_EMAIL = args.email;

const STATUS_STYLE = {
  clean:      { icon: '✓', colour: '\x1b[32m' },
  suspicious: { icon: '⚠', colour: '\x1b[33m' },
  flagged:    { icon: '✗', colour: '\x1b[31m' },
};
const RESET = '\x1b[0m';

async function run(batchDir) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`[shield] Academic Integrity Shield — ${ASSIGNMENT_LABEL}`);
  console.log(`[shield] Processing: ${batchDir}`);
  console.log(`${'='.repeat(60)}\n`);

  const submissions = ingestDirectory(batchDir);
  console.log(`[shield] Submissions loaded: ${submissions.map((s) => s.studentName).join(', ')}`);

  const storedFingerprints = loadAllFingerprints(submissions.map((s) => s.studentName));
  console.log(`[shield] Fingerprints found in RAM: ${Object.keys(storedFingerprints).length}/${submissions.length}`);

  const analysisResults = await analyseAll(submissions, storedFingerprints);
  const scoredResults = scoreAll(analysisResults, submissions);

  printSummary(scoredResults);

  const studentHistories = {};
  for (const result of scoredResults) {
    saveFingerprint(result.studentName, result.aiGen);
    appendHistory(result.studentName, ASSIGNMENT_LABEL, result.riskScore, result.status);
    if (result.status === 'flagged') {
      const totalFlags = incrementFlagCount(result.studentName);
      if (totalFlags >= 2) {
        console.warn(`[shield] ⚠  REPEAT OFFENDER: ${result.studentName} has been flagged ${totalFlags} times`);
      }
    }
    studentHistories[result.studentName] = getStudentHistory(result.studentName);
  }

  let reportPath;
  try {
    reportPath = generateReport(scoredResults, ASSIGNMENT_LABEL, studentHistories);
  } catch (err) {
    console.error(`[shield] Report generation error: ${err.message}`);
    console.error('[shield] Ensure Python dependencies are installed: pip install -r requirements.txt');
    process.exit(1);
  }

  if (!args['no-email']) {
    try {
      await deliverReport(reportPath, ASSIGNMENT_LABEL, scoredResults);
    } catch (err) {
      console.warn(`[shield] Email delivery failed (report still saved): ${err.message}`);
    }
  } else {
    console.log(`[shield] Email skipped (--no-email). Report at: ${reportPath}`);
  }

  console.log(`\n[shield] Done. Report: ${reportPath}\n`);
  return reportPath;
}

function printSummary(scoredResults) {
  console.log('\n--- INTEGRITY REPORT SUMMARY ---');
  for (const r of scoredResults) {
    const { icon, colour } = STATUS_STYLE[r.status];
    console.log(`${colour}${icon} ${r.studentName.padEnd(30)} Score: ${String(r.riskScore).padStart(3)}  [${r.status.toUpperCase()}]${RESET}`);
    if (r.status !== 'clean') {
      if (r.verbatim.matchedStudents.length > 0)
        console.log(`     Verbatim match: ${r.verbatim.matchedStudents.join(', ')} (${r.verbatim.overlapPercent}% overlap)`);
      if (r.structural.similarStudents.length > 0)
        console.log(`     Structural match: ${r.structural.similarStudents.join(', ')}`);
      if (r.aiGen.aiLikelihoodScore > 50)
        console.log(`     AI likelihood: ${r.aiGen.aiLikelihoodScore}% — ${r.aiGen.reasoning}`);
      if (r.metaAnomaly.anomalies.length > 0)
        console.log(`     Metadata: ${r.metaAnomaly.anomalies.map((a) => a.description).join('; ')}`);
    }
  }
  console.log('--------------------------------\n');
}

if (args.demo) {
  run('./test-submissions');
} else if (args['batch-dir']) {
  run(args['batch-dir']);
} else if (args.watch) {
  const uploadsDir = process.env.UPLOADS_DIR || './uploads';
  console.log(`[shield] Watching ${uploadsDir} for new uploads...`);
  let debounce;
  watch(uploadsDir, { persistent: true }, () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => run(uploadsDir), 3000);
  });
} else {
  console.log(`Usage:
  node main.js --demo                    Run with test-submissions/
  node main.js --batch-dir <path>        Process all files in directory
  node main.js --watch                   Watch uploads/ for new files
  node main.js --no-email               Skip email, save report to output/
  node main.js --assignment "HW 1"      Set assignment label`);
}
