import { execFileSync } from 'child_process';
import { writeFileSync, unlinkSync, mkdirSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const PYTHON = process.env.PYTHON_BIN || 'python3';
const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(MODULE_DIR, '..');
const REPORT_SCRIPT = resolve(PROJECT_ROOT, 'scripts', 'generate_report.py');
const OUTPUT_DIR = resolve(process.env.OUTPUT_DIR || resolve(PROJECT_ROOT, 'output'));

export function generateReport(scoredResults, assignmentLabel, studentHistories) {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const reportPath = join(OUTPUT_DIR, `integrity_report_${timestamp}.docx`);
  const payloadPath = join(OUTPUT_DIR, `report_payload_${timestamp}.json`);

  writeFileSync(payloadPath, JSON.stringify({
    assignmentLabel,
    generatedAt: new Date().toISOString(),
    reportPath,
    results: scoredResults,
    histories: studentHistories,
  }, null, 2), 'utf-8');

  try {
    execFileSync(PYTHON, [REPORT_SCRIPT, payloadPath], { encoding: 'utf-8', timeout: 60_000 });
    console.log(`[report] Generated: ${reportPath}`);
    return reportPath;
  } catch (err) {
    console.error(`[report] Python report generation failed: ${err.message}`);
    throw err;
  } finally {
    unlinkSync(payloadPath);
  }
}
