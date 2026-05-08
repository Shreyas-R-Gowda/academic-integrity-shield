# Academic Integrity Shield

Academic Integrity Shield is an AI-powered academic integrity assistant that reviews a batch of student submissions, detects suspicious similarity and AI-generated writing patterns, and produces a professor-ready `.docx` report.

Built for Samsung PRISM | OpenClaw | Phase 2 Final Submission.

## Problem Statement

Faculty often receive large batches of assignments and have limited time to inspect plagiarism, AI-assisted rewriting, repeated submission patterns, and metadata anomalies. Traditional plagiarism tools mostly focus on exact overlap and can miss structurally similar or AI-polished work.

Academic Integrity Shield helps educators triage submissions faster by combining similarity checks, AI-writing indicators, metadata signals, and student history into an evidence-backed integrity report. It is designed as a decision-support tool: it flags risk and explains evidence, but the final academic judgment remains with the instructor.

## Key Features

- Ingests `.txt`, `.pdf`, `.docx`, and `.zip` student submissions
- Compares submissions for verbatim overlap and structural similarity
- Estimates AI-generation likelihood using writing-style heuristics and LLM reasoning
- Checks metadata anomalies such as suspiciously close submission timestamps
- Maintains lightweight student history and repeat-flag memory
- Generates a formatted `.docx` integrity report for faculty review
- Runs as a local CLI and as a packaged OpenClaw skill

## Architecture

```mermaid
flowchart LR
    A["Student submissions<br/>TXT, PDF, DOCX, ZIP"] --> B["Ingestion<br/>src/ingest.js"]
    B --> C["Text extraction<br/>scripts/extract.py"]
    C --> D["Analysis engine<br/>src/analyse.js"]
    E["Student memory<br/>data/ram"] --> D
    D --> F["Risk scoring<br/>src/score.js"]
    F --> G["Report payload<br/>src/report.js"]
    G --> H["DOCX generator<br/>scripts/generate_report.py"]
    H --> I["Integrity report<br/>output/*.docx"]
    I --> J["Optional delivery<br/>SMTP / OpenClaw channel"]
```

## How It Works

Each submission receives a `0-100` risk score:

- `0-30`: clean
- `31-69`: suspicious
- `70-100`: flagged

Signals considered:

- Verbatim similarity between submissions
- Structural similarity and shared argument flow
- AI-generation likelihood
- Metadata anomalies
- Prior submission history and repeated flags

## Tech Stack

- Node.js 22+
- Groq API through an OpenAI-compatible client
- Python 3
- `pdfplumber`
- `python-docx`
- OpenClaw skill packaging
- Optional Telegram delivery through the OpenClaw gateway
- Optional SMTP email delivery

## Local Setup

Install dependencies:

```bash
npm install
python3 -m pip install -r requirements.txt
```

Create an environment file:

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

## Demo Commands

Run the bundled sample demo:

```bash
npm test
```

Equivalent command:

```bash
node main.js --demo --no-email --assignment "Hackathon Demo"
```

Run on your own batch directory:

```bash
node main.js --batch-dir ./uploads --no-email --assignment "Assignment 1"
```

Run the packaged OpenClaw skill demo:

```bash
cd ~/.openclaw/workspace/skills/integrity-shield
node skill-entry.js --demo --assignment "OpenClaw Demo"
```

## Sample Output

The demo loads the bundled files in `test-submissions/`, analyzes each submission, prints a terminal summary, and writes a Word report to `output/`.

Expected terminal shape:

```text
[shield] Academic Integrity Shield - Hackathon Demo
[shield] Processing: ./test-submissions
[shield] Submissions loaded: Alice Johnson, Ben Carter, Clara Nguyen, ...
[shield] Fingerprints found in RAM: 9/9

--- INTEGRITY REPORT SUMMARY ---
✓ Alice Johnson                  Score:  10  [CLEAN]
⚠ David Okafor                   Score:  47  [SUSPICIOUS]
✗ Frank Miller                   Score:  83  [FLAGGED]
✗ Grace Lee                      Score:  78  [FLAGGED]
✗ Henry Patel                    Score:  81  [FLAGGED]
--------------------------------

[report] Generated: output/integrity_report_<timestamp>.docx
[shield] Email skipped (--no-email). Report at: output/integrity_report_<timestamp>.docx
```

Latest verified report artifact included in this repo:

```text
output/integrity_report_2026-05-07T10-36-10.docx
```

## Demo Video

[Watch the demo videos on Google Drive](https://drive.google.com/drive/u/0/folders/1qj7y4xGOnSae4hB6SxLCMZ5FcNCcKiwt)

## Report Preview

The generated report is structured for faculty review:

| Section | What judges should notice |
| --- | --- |
| Cover page | Assignment name, generation timestamp, professional report title |
| Submission summary | Student, file, risk score, status, and primary concern |
| Batch statistics | Total clean, suspicious, and flagged submissions |
| Evidence blocks | Verbatim matches, structural matches, AI-writing indicators, metadata anomalies |
| Appendix | Raw signal breakdown for auditability |

Demo set behavior consistently flags:

- Frank Miller
- Grace Lee
- Henry Patel

## OpenClaw Integration

The core system works as a standalone Node.js + Python pipeline and has also been packaged as an OpenClaw skill.

OpenClaw skill location:

```text
~/.openclaw/workspace/skills/integrity-shield/
```

OpenClaw packaging includes:

- `SKILL.md` for activation rules and I/O contract
- `skill-entry.js` as the OpenClaw entry point
- Telegram channel integration through the OpenClaw gateway

For the submission, the most reliable demo path is the packaged OpenClaw skill run locally. Telegram integration is available as an additional channel.

## Telegram Testing Notes

Telegram does not trigger the integrity skill from a plain greeting alone. To activate the skill through OpenClaw, send files with integrity-related intent such as `plagiarism`, `integrity check`, `similarity`, or `AI-generated`.

Example caption:

```text
Run a plagiarism and AI-generated content check for Assignment 1
```

## Repository Checklist

- Source code
- README
- Hackathon runbook
- AI disclosure
- Presentation deck
- Sample submissions
- Sample output report

## APK / SDK Note

This project does not ship an Android APK or mobile SDK.

For Samsung PRISM OpenClaw submission purposes, the relevant packaged artifact is the OpenClaw skill bundle:

```text
~/.openclaw/workspace/skills/integrity-shield/
```

This bundle contains `SKILL.md`, `skill-entry.js`, and the supporting `src/` and `scripts/` modules.

## Security

Before making the repository public:

- remove real API keys and bot tokens
- do not commit `.env`
- rotate any exposed Groq, OpenRouter, Telegram, or SMTP secrets

## Submission Positioning

Theme fit: `Productivity Platforms`

Positioning statement:

> Academic Integrity Shield is an AI-powered academic integrity assistant that analyzes student submissions, detects plagiarism and AI-generated patterns, scores risk, and generates structured integrity reports, packaged as an OpenClaw skill for educator workflows.
