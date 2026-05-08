# Academic Integrity Shield

Academic Integrity Shield is an AI-powered academic misconduct analysis system that reviews student submissions, detects suspicious similarity and AI-generated writing patterns, and produces a professor-ready `.docx` integrity report.

Built for Samsung PRISM | OpenClaw | Phase 2 Final Submission.

## What It Does

- Ingests `.txt`, `.pdf`, `.docx`, and `.zip` student submissions
- Compares submissions for verbatim overlap and structural similarity
- Estimates AI-generation likelihood using writing-style heuristics
- Checks metadata anomalies such as suspiciously close timestamps
- Maintains lightweight student history and repeat-offender memory
- Generates a formatted `.docx` integrity report for faculty review

This project is designed as a decision-support tool. It surfaces evidence and risk scores, but final academic judgment remains with the instructor.

## OpenClaw Integration

The core system works as a standalone Node.js + Python pipeline, and it has also been packaged as an OpenClaw skill.

OpenClaw skill location:

```text
~/.openclaw/workspace/skills/integrity-shield/
```

OpenClaw packaging includes:

- `SKILL.md` for activation rules and I/O contract
- `skill-entry.js` as the OpenClaw entry point
- Telegram channel integration through the OpenClaw gateway

For the submission, the most reliable demo path is the packaged OpenClaw skill run locally. Telegram integration is available as an additional channel.

## Architecture

- `main.js` - CLI orchestrator
- `src/ingest.js` - submission ingestion for TXT, PDF, DOCX, ZIP
- `src/analyse.js` - LLM-based similarity and AI-generation checks
- `src/score.js` - risk scoring and metadata anomaly scoring
- `src/memory.js` - durable file-based memory for fingerprints and history
- `src/report.js` - report payload preparation and Python handoff
- `scripts/extract.py` - PDF/DOCX text extraction
- `scripts/generate_report.py` - `.docx` report generation
- `src/deliver.js` - optional SMTP email delivery

## Tech Stack

- Node.js 22+
- Groq API via OpenAI-compatible client
- Python 3
- `pdfplumber`
- `python-docx`
- OpenClaw
- Telegram via OpenClaw channel integration

## Risk Scoring

Each submission receives a `0-100` risk score:

- `0-30` -> Clean
- `31-69` -> Suspicious
- `70-100` -> Flagged

Signals considered:

- Verbatim similarity
- Structural similarity
- AI-generation likelihood
- Metadata anomalies
- Prior submission history

## Local Setup

### 1. Install dependencies

```bash
npm install
python3 -m pip install -r requirements.txt
```

### 2. Configure environment

```bash
cp .env.example .env
```

Minimum required values:

```env
GROQ_API_KEY=your_groq_api_key
ASSIGNMENT_LABEL=CS101 Essay Assignment
OUTPUT_DIR=./output
RAM_DIR=./data/ram
```

SMTP values are only required if email delivery is used.

## Run the Project

### Demo with bundled sample submissions

```bash
npm test
```

Equivalent:

```bash
node main.js --demo --no-email
```

### Run on a batch directory

```bash
node main.js --batch-dir ./uploads --no-email --assignment "Assignment 1"
```

### OpenClaw packaged skill demo

```bash
cd ~/.openclaw/workspace/skills/integrity-shield
node skill-entry.js --demo --assignment "OpenClaw Demo"
```

## Verified Demo Output

Latest verified local runs generated reports such as:

- `output/integrity_report_2026-05-07T10-36-10.docx`
- `output/integrity_report_2026-05-07T08-47-33.docx`

In the bundled demo set, the system consistently flags:

- `Frank Miller`
- `Grace Lee`
- `Henry Patel`

## Telegram Testing Notes

Telegram does not trigger the integrity skill from a plain greeting alone. To activate the skill through OpenClaw, send:

1. files, and
2. integrity-related intent such as `plagiarism`, `integrity check`, `similarity`, or `AI-generated`

Example caption:

```text
Run a plagiarism and AI-generated content check for Assignment 1
```

## Repository Checklist

This repo is intended to include:

- Source code
- README
- AI disclosure
- Presentation
- Demo video
- Sample output artifacts

## APK / SDK Note

This project does not ship an Android APK or mobile SDK.

For Samsung PRISM OpenClaw submission purposes, the relevant packaged artifact is the OpenClaw skill bundle:

```text
~/.openclaw/workspace/skills/integrity-shield/
```

This bundle contains:

- `SKILL.md`
- `skill-entry.js`
- supporting `src/` and `scripts/` modules

It is the deployable integration unit used by OpenClaw.

## Security

Before making the repository public:

- remove real API keys and bot tokens
- do not commit `.env`
- rotate any exposed Groq, OpenRouter, or Telegram secrets

## Submission Context

Theme fit: `Productivity Platforms`

Positioning statement:

> An AI-powered academic integrity assistant that analyzes student submissions, detects plagiarism and AI-generated patterns, scores risk, and generates structured integrity reports, packaged as an OpenClaw skill.
