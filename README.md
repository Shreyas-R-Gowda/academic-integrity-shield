# Academic Integrity Shield

## Overview

An AI-powered academic integrity platform that analyzes student submissions for plagiarism, AI-generated writing patterns, and metadata anomalies -- producing structured faculty-ready reports. Built for Samsung PRISM OpenClaw hackathon.

## Highlights

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white) ![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white) ![Groq](https://img.shields.io/badge/Groq-LLM-F55036) ![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white) ![OpenClaw](https://img.shields.io/badge/OpenClaw-skill-6F42C1) ![Samsung PRISM](https://img.shields.io/badge/Samsung%20PRISM-OpenClaw-1428A0)

> Built an AI-powered academic integrity platform (Samsung PRISM OpenClaw) using Node.js, Groq LLM, and Python; detects plagiarism, AI-generated writing, and metadata anomalies across student submission batches -- outputs structured faculty-ready .docx reports with 0-100 risk scores.

## How it works

Each submission receives a `0-100` risk score:

- `0-30`: clean
- `31-69`: suspicious
- `70-100`: flagged

The score is based on five signals:

- Verbatim similarity: direct text overlap between submissions.
- Structural similarity: shared argument flow, organization, and phrasing patterns.
- AI-generation likelihood: writing-style indicators and LLM-assisted reasoning.
- Metadata anomalies: suspicious timestamps, file patterns, or submission context.
- Student history: prior submission fingerprints and repeat-flag memory.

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

## Features

- Ingests `.txt`, `.pdf`, `.docx`, and `.zip` student submissions.
- Runs batch-level comparison for verbatim overlap and structural similarity.
- Estimates AI-generated writing likelihood using heuristics and LLM reasoning.
- Detects metadata anomalies such as closely clustered submission timestamps.
- Maintains lightweight student history for repeated risk patterns.
- Produces formatted `.docx` integrity reports for faculty review.
- Supports local CLI execution, Docker-based runs, and OpenClaw skill packaging.
- Offers optional Telegram and SMTP delivery channels.

## Tech stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Runtime | Node.js 22 | CLI orchestration, ingestion, analysis, scoring, and report payload generation |
| AI/LLM | Groq API via OpenAI-compatible client | LLM-assisted reasoning for writing-pattern analysis |
| Document parsing | Python + pdfplumber + python-docx | Text extraction and Word report generation |
| Containerization | Docker + docker-compose | Reproducible local execution |
| Skill packaging | OpenClaw | Samsung PRISM skill packaging and workflow integration |
| Optional delivery | Telegram, SMTP | Report notifications and delivery channels |

## Getting started

### Prerequisites

- Node.js 22+
- Python 3.10+
- Docker (optional)
- Groq API key (free at console.groq.com)

### Installation

```bash
npm install
python3 -m pip install -r requirements.txt
cp .env.example .env
```

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes | Groq API key used by the OpenAI-compatible client |
| `ASSIGNMENT_LABEL` | Yes | Assignment name printed in terminal output and reports |
| `OUTPUT_DIR` | Yes | Directory where generated `.docx` reports are written |
| `RAM_DIR` | Yes | Directory used for lightweight student history and fingerprints |
| `SMTP_*` | No | SMTP settings for optional email delivery |
| `TELEGRAM_*` | No | Telegram settings for optional Telegram delivery |

### Run the demo

```bash
npm test
```

OR

```bash
node main.js --demo --no-email --assignment "Demo Assignment"
```

### Run on your own submissions

```bash
node main.js --batch-dir ./uploads --no-email --assignment "Assignment 1"
```

## Sample output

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

## Screenshots

![Terminal summary](./screenshots/terminal-summary.png)
![Generated report](./screenshots/generated-report.png)

## Demo video

[Watch the demo videos on Google Drive](https://drive.google.com/drive/u/0/folders/1qj7y4xGOnSae4hB6SxLCMZ5FcNCcKiwt)

## Report structure

| Section | What faculty receives |
| --- | --- |
| Cover page | Assignment name, generation timestamp, professional report title |
| Submission summary | Student, file, risk score, status, and primary concern |
| Batch statistics | Total clean, suspicious, and flagged submissions |
| Evidence blocks | Verbatim matches, structural matches, AI-writing indicators, metadata anomalies |
| Appendix | Raw signal breakdown for auditability |

## OpenClaw integration

The project can run as a standalone local pipeline and is also packaged for OpenClaw so the same integrity-check workflow can be invoked as a Samsung PRISM skill.

OpenClaw skill location:

```text
~/.openclaw/workspace/skills/integrity-shield/
```

OpenClaw packaging includes:

- `SKILL.md` for activation rules and I/O contract
- `skill-entry.js` as the OpenClaw entry point
- Telegram channel integration through the OpenClaw gateway

For the submission, the most reliable demo path is the packaged OpenClaw skill run locally. Telegram integration is available as an additional channel.

## Future enhancements

- Web dashboard for faculty with submission upload and report download
- LMS integration (Canvas, Moodle) via API
- Real-time Telegram/Slack alerts when a flagged submission is detected
- Multi-language submission support
- Fine-tuned AI-writing classifier trained on student writing samples

## Author

Shreyas R Gowda  
B.E. (CSE) · R.V. College of Engineering, Bengaluru  
GitHub: https://github.com/Shreyas-R-Gowda

## Project documents
Hackathon runbook, AI disclosure, and presentation deck are in the [docs/](./docs/) folder.
