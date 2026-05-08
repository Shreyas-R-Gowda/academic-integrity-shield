import { execFileSync } from 'child_process';
import { readFileSync, statSync, readdirSync, mkdirSync, rmSync } from 'fs';
import { join, extname, basename, resolve } from 'path';
import AdmZip from 'adm-zip';
import { tmpdir } from 'os';

const PYTHON = process.env.PYTHON_BIN || 'python3';
const EXTRACT_SCRIPT = resolve('./scripts/extract.py');

function extractFile(filePath) {
  const ext = extname(filePath).toLowerCase();
  const stat = statSync(filePath);

  const meta = {
    created: stat.birthtime.toISOString(),
    modified: stat.mtime.toISOString(),
    sizeBytes: stat.size,
  };

  let text = '';

  if (ext === '.txt') {
    text = readFileSync(filePath, 'utf-8');
  } else if (ext === '.pdf' || ext === '.docx') {
    try {
      const result = execFileSync(PYTHON, [EXTRACT_SCRIPT, filePath], {
        encoding: 'utf-8',
        timeout: 60_000,
      });
      const parsed = JSON.parse(result);
      text = parsed.text || '';
      if (parsed.meta) Object.assign(meta, parsed.meta);
    } catch (err) {
      console.warn(`[ingest] Python extraction failed for ${filePath}: ${err.message}`);
      text = '';
    }
  } else {
    throw new Error(`Unsupported file type: ${ext}`);
  }

  return { text: text.trim(), meta };
}

function deriveStudentName(filename) {
  return basename(filename, extname(filename))
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ingestFile(filePath) {
  const filename = basename(filePath);
  const { text, meta } = extractFile(filePath);
  return {
    studentName: deriveStudentName(filename),
    filename,
    filePath,
    text,
    meta,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

export function ingestDirectory(dirPath) {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const submissions = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = join(dirPath, entry.name);
    const ext = extname(entry.name).toLowerCase();

    if (ext === '.zip') {
      submissions.push(...expandZip(fullPath));
    } else if (['.pdf', '.docx', '.txt'].includes(ext)) {
      try {
        submissions.push(ingestFile(fullPath));
      } catch (err) {
        console.warn(`[ingest] Skipping ${entry.name}: ${err.message}`);
      }
    }
  }

  if (submissions.length === 0) {
    throw new Error(`No supported files found in ${dirPath}`);
  }

  console.log(`[ingest] Loaded ${submissions.length} submission(s) from ${dirPath}`);
  return submissions;
}

function expandZip(zipPath) {
  const tmpDir = join(tmpdir(), `shield-zip-${Date.now()}`);
  mkdirSync(tmpDir, { recursive: true });
  try {
    new AdmZip(zipPath).extractAllTo(tmpDir, true);
    return ingestDirectory(tmpDir);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}
