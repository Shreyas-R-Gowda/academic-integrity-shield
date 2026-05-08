import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

const MODEL = 'llama-3.1-8b-instant';

const SYSTEM_PROMPT = `You are an academic integrity analysis engine.
You analyse student submissions strictly, impartially, and evidence-based.
Always respond with valid JSON matching the schema requested — no markdown fences, no extra text.
Never fabricate evidence. If insufficient text to judge, return low scores with reason "insufficient_text".`;

const GRAMMAR_LEVELS = new Set(['low', 'medium', 'high']);

export async function analyseAll(submissions, storedFingerprints = {}) {
  console.log(`[analyse] Starting analysis of ${submissions.length} submission(s) via Groq (${MODEL})...`);

  const textIndex = submissions.map((s, i) => ({
    id: i,
    name: s.studentName,
    excerpt: s.text.slice(0, 3000),
    wordCount: s.wordCount,
  }));

  const results = [];
  for (let idx = 0; idx < submissions.length; idx++) {
    const sub = submissions[idx];
    console.log(`[analyse] (${idx + 1}/${submissions.length}) ${sub.studentName}...`);
    results.push(await analyseSingle(sub, idx, textIndex, storedFingerprints[sub.studentName]));
  }

  return results;
}

async function analyseSingle(submission, idx, textIndex, storedFingerprint) {
  const others = textIndex.filter((t) => t.id !== idx);
  const excerpt = textIndex[idx].excerpt;

  const verbatim = await checkVerbatimSimilarity(excerpt, submission.studentName, others);
  const structural = await checkStructuralSimilarity(excerpt, submission.studentName, others);
  const aiGen = await checkAIGeneration(excerpt, submission.studentName, storedFingerprint);

  return {
    studentName: submission.studentName,
    filename: submission.filename,
    wordCount: submission.wordCount,
    verbatim,
    structural,
    aiGen,
    metaAnomaly: { anomalies: [], rawScore: 0 },
  };
}

// ── Check 1: Verbatim Similarity ──────────────────────────────────────────────

async function checkVerbatimSimilarity(text, studentName, others) {
  if (others.length === 0) {
    return { overlapPercent: 0, matchedStudents: [], evidence: [], rawScore: 0 };
  }

  const othersJson = JSON.stringify(
    others.map((o) => ({ name: o.name, excerpt: o.excerpt.slice(0, 600) }))
  );

  const prompt = `Compare this student submission against others for verbatim or near-verbatim text overlap.

TARGET STUDENT: ${studentName}
TARGET TEXT:
${text.slice(0, 1800)}

OTHER SUBMISSIONS (JSON):
${othersJson}

Identify passages that appear word-for-word or nearly identical between the target and any other submission.

Respond ONLY with this JSON (no markdown, no explanation outside the JSON):
{
  "overlapPercent": <0-100 integer>,
  "matchedStudents": [<names>],
  "evidence": [
    {
      "matchedStudent": "<name>",
      "passage": "<first 200 chars of shared passage>",
      "confidence": <0-100>
    }
  ]
}`;

  try {
    const data = parseJSON(await llm(prompt));
    const overlap = clamp(data.overlapPercent ?? 0, 0, 100);
    let rawScore = 0;
    if (overlap >= 70) rawScore = 40;
    else if (overlap >= 40) rawScore = 20 + Math.round(((overlap - 40) / 30) * 15);
    else if (overlap >= 20) rawScore = Math.round(((overlap - 20) / 20) * 20);
    console.log(`  [verbatim] ${studentName}: ${overlap}% overlap → ${rawScore}pts`);
    return { overlapPercent: overlap, matchedStudents: data.matchedStudents ?? [], evidence: data.evidence ?? [], rawScore };
  } catch (err) {
    console.warn(`  [verbatim] failed for ${studentName}: ${err.message}`);
    return { overlapPercent: 0, matchedStudents: [], evidence: [], rawScore: 0 };
  }
}

// ── Check 2: Structural Similarity ───────────────────────────────────────────

async function checkStructuralSimilarity(text, studentName, others) {
  if (others.length === 0) {
    return { structuralMatchScore: 0, similarStudents: [], evidence: [], rawScore: 0 };
  }

  const othersJson = JSON.stringify(
    others.map((o) => ({ name: o.name, excerpt: o.excerpt.slice(0, 500) }))
  );

  const prompt = `Analyse structural and argumentative similarity between student submissions.
Check for: same argument flow, paragraph ordering, essay organisation, section structure — even when different words are used.

TARGET STUDENT: ${studentName}
TARGET TEXT:
${text.slice(0, 2000)}

OTHER SUBMISSIONS (JSON):
${othersJson}

Respond ONLY with this JSON:
{
  "structuralMatchScore": <0-100>,
  "similarStudents": [<names>],
  "evidence": [
    {
      "matchedStudent": "<name>",
      "observation": "<specific structural pattern shared, max 200 chars>",
      "confidence": <0-100>
    }
  ]
}`;

  try {
    const data = parseJSON(await llm(prompt));
    const matchScore = clamp(data.structuralMatchScore ?? 0, 0, 100);
    const rawScore = matchScore > 60 ? Math.round(((matchScore - 60) / 40) * 25) : 0;
    console.log(`  [structural] ${studentName}: ${matchScore}% structural match → ${rawScore}pts`);
    return { structuralMatchScore: matchScore, similarStudents: data.similarStudents ?? [], evidence: data.evidence ?? [], rawScore };
  } catch (err) {
    console.warn(`  [structural] failed for ${studentName}: ${err.message}`);
    return { structuralMatchScore: 0, similarStudents: [], evidence: [], rawScore: 0 };
  }
}

// ── Check 3: AI-Generation Detection ─────────────────────────────────────────

async function checkAIGeneration(text, studentName, storedFingerprint) {
  const fingerprintCtx = storedFingerprint
    ? `\nSTORED FINGERPRINT (prior submissions): ${JSON.stringify(storedFingerprint)}`
    : '\n(No prior fingerprint — first submission.)';

  const prompt = `Detect AI-generated content in this academic submission.
Signals: high lexical diversity (TTR > 0.75), absence of personal voice/anecdotes, perfect grammar with no contractions, unnaturally consistent sentence rhythm, no student-typical errors.
${fingerprintCtx}

STUDENT: ${studentName}
TEXT:
${text.slice(0, 2500)}

Respond ONLY with this JSON:
{
  "aiLikelihoodScore": <0-100>,
  "ttr": <0.0-1.0 estimate>,
  "hasPersonalVoice": <true|false>,
  "grammarPerfection": <"low"|"medium"|"high">,
  "styleDriftFromHistory": <0-100 or null>,
  "flags": [<specific observations>],
  "reasoning": "<one sentence>"
}`;

  try {
    const data = parseJSON(await llm(prompt));
    const likelihood = clamp(data.aiLikelihoodScore ?? 0, 0, 100);
    let rawScore = 0;
    if (likelihood >= 70) rawScore = Math.round(((likelihood - 70) / 30) * 25);
    else if (likelihood >= 50) rawScore = Math.round(((likelihood - 50) / 20) * 15);
    if (data.styleDriftFromHistory != null && data.styleDriftFromHistory > 35) {
      rawScore = Math.min(25, rawScore + 10);
    }
    const grammarPerfection = GRAMMAR_LEVELS.has(data.grammarPerfection) ? data.grammarPerfection : 'medium';
    console.log(`  [ai-gen] ${studentName}: ${likelihood}% AI likelihood → ${rawScore}pts`);
    return {
      aiLikelihoodScore: likelihood,
      ttr: data.ttr ?? null,
      hasPersonalVoice: data.hasPersonalVoice ?? true,
      grammarPerfection,
      styleDriftFromHistory: data.styleDriftFromHistory ?? null,
      flags: data.flags ?? [],
      reasoning: data.reasoning ?? '',
      rawScore,
    };
  } catch (err) {
    console.warn(`  [ai-gen] failed for ${studentName}: ${err.message}`);
    return { aiLikelihoodScore: 0, ttr: null, hasPersonalVoice: true, grammarPerfection: 'medium', styleDriftFromHistory: null, flags: [], reasoning: 'Analysis failed', rawScore: 0 };
  }
}

// ── LLM call with retry/backoff ───────────────────────────────────────────────

async function llm(prompt, retries = 5) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model: MODEL,
        max_tokens: 1024,
        temperature: 0,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
      });
      return response.choices[0].message.content;
    } catch (err) {
      const is429 = err?.status === 429 || err?.message?.includes('429');
      const isNetwork = err?.message?.includes('Connection error') || err?.code === 'ECONNRESET' || err?.code === 'ETIMEDOUT';
      if ((is429 || isNetwork) && attempt < retries) {
        const match = err.message?.match(/try again in (\d+(?:\.\d+)?)s/i);
        const wait = match ? Math.ceil(parseFloat(match[1]) * 1000) + 500 : (2 ** attempt) * 3000;
        console.log(`  [llm] ${is429 ? 'rate limited' : 'connection error'} — retrying in ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/${retries})`);
        await new Promise((r) => setTimeout(r, wait));
      } else {
        throw err;
      }
    }
  }
  throw new Error('LLM call failed after all retries');
}

// ── Utilities ─────────────────────────────────────────────────────────────────

function parseJSON(text) {
  const cleaned = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
  return JSON.parse(cleaned);
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}
