const THRESHOLDS = { clean: 30, suspicious: 69 };

const ANOMALY = {
  MTIME_COLLISION: 'modified_timestamp_collision',
  MTIME_CLOSE: 'modified_timestamp_close',
  CTIME_COLLISION: 'created_timestamp_collision',
};

export function scoreAll(analysisResults, submissions) {
  const withMeta = crossCompareMetadata(analysisResults, submissions);
  return withMeta.map((result) => {
    const total = computeTotal(result);
    return { ...result, riskScore: total, status: classify(total) };
  });
}

function computeTotal(result) {
  const v = result.verbatim?.rawScore ?? 0;
  const s = result.structural?.rawScore ?? 0;
  const a = result.aiGen?.rawScore ?? 0;
  const m = result.metaAnomaly?.rawScore ?? 0;
  return Math.min(100, v + s + a + m);
}

function classify(score) {
  if (score <= THRESHOLDS.clean) return 'clean';
  if (score <= THRESHOLDS.suspicious) return 'suspicious';
  return 'flagged';
}

function crossCompareMetadata(results, submissions) {
  const timestamps = submissions.map((s) => ({
    name: s.studentName,
    mtime: new Date(s.meta.modified).getTime(),
    ctime: new Date(s.meta.created).getTime(),
  }));

  return results.map((result) => {
    const own = timestamps.find((t) => t.name === result.studentName);
    if (!own) return result;

    const anomalies = [];
    let rawScore = 0;

    for (const other of timestamps) {
      if (other.name === result.studentName) continue;

      const mtimeDiff = Math.abs(own.mtime - other.mtime) / 1000;
      const ctimeDiff = Math.abs(own.ctime - other.ctime) / 1000;

      if (mtimeDiff <= 60) {
        anomalies.push({ type: ANOMALY.MTIME_COLLISION, matchedStudent: other.name, diffSeconds: Math.round(mtimeDiff), description: `Last-modified timestamps are within ${Math.round(mtimeDiff)}s of ${other.name}'s submission` });
        rawScore = Math.max(rawScore, 10);
      } else if (mtimeDiff <= 300) {
        anomalies.push({ type: ANOMALY.MTIME_CLOSE, matchedStudent: other.name, diffSeconds: Math.round(mtimeDiff), description: `Last-modified timestamps are within ${Math.round(mtimeDiff / 60)}min of ${other.name}'s submission` });
        rawScore = Math.max(rawScore, 5);
      }

      if (ctimeDiff <= 120) {
        anomalies.push({ type: ANOMALY.CTIME_COLLISION, matchedStudent: other.name, diffSeconds: Math.round(ctimeDiff), description: `File creation timestamps are within ${Math.round(ctimeDiff)}s of ${other.name}'s submission` });
        rawScore = Math.max(rawScore, 5);
      }
    }

    return {
      ...result,
      metaAnomaly: { ...result.metaAnomaly, anomalies, rawScore },
    };
  });
}
