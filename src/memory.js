import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, resolve } from 'path';

const RAM_DIR = resolve(process.env.RAM_DIR || './data/ram');
mkdirSync(RAM_DIR, { recursive: true });

function keyToPath(key) {
  return join(RAM_DIR, `${key.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
}

export function ramGet(key) {
  try {
    return JSON.parse(readFileSync(keyToPath(key), 'utf-8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export function ramSet(key, value) {
  writeFileSync(keyToPath(key), JSON.stringify(value, null, 2), 'utf-8');
}

export function loadAllFingerprints(studentNames) {
  const fingerprints = {};
  for (const name of studentNames) {
    const fp = ramGet(`fingerprint:${nameToId(name)}`);
    if (fp) fingerprints[name] = fp;
  }
  return fingerprints;
}

export function saveFingerprint(studentName, aiGenResult) {
  ramSet(`fingerprint:${nameToId(studentName)}`, {
    ttr: aiGenResult.ttr,
    hasPersonalVoice: aiGenResult.hasPersonalVoice,
    grammarPerfection: aiGenResult.grammarPerfection,
    updatedAt: new Date().toISOString(),
  });
}

export function appendHistory(studentName, assignment, score, status) {
  const key = `history:${nameToId(studentName)}`;
  const history = ramGet(key) ?? [];
  history.push({ date: new Date().toISOString(), assignment, score, status });
  ramSet(key, history);
}

export function incrementFlagCount(studentName) {
  const key = `flagged:${nameToId(studentName)}`;
  const updated = (ramGet(key) ?? 0) + 1;
  ramSet(key, updated);
  return updated;
}

export function getStudentHistory(studentName) {
  const id = nameToId(studentName);
  return {
    fingerprint: ramGet(`fingerprint:${id}`),
    history: ramGet(`history:${id}`) ?? [],
    flagCount: ramGet(`flagged:${id}`) ?? 0,
  };
}

function nameToId(name) {
  return name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
}
