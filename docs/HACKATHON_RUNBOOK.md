# Academic Integrity Shield Hackathon Runbook

Use this runbook during judging or mentor review. It is written for a short live demo where reliability and clarity matter more than showing every internal detail.

## 30-Second Pitch

Professors receive large batches of submissions, but manual integrity review is slow and traditional plagiarism tools mainly catch exact overlap. Academic Integrity Shield analyzes a batch of student work, combines similarity, AI-writing, metadata, and history signals, then generates a professor-ready integrity report with evidence blocks.

Important framing: this is not an automatic punishment system. It is a decision-support assistant that helps educators decide what to inspect.

## What To Show

1. Problem: instructors need evidence-first triage for many submissions.
2. Input: a folder of mixed student submissions.
3. Processing: the CLI or OpenClaw skill runs the integrity pipeline.
4. Output: a terminal risk summary and a generated `.docx` report.
5. Trust: the report explains why each case was flagged.

## Architecture

```mermaid
flowchart TD
    A["Batch upload<br/>TXT / PDF / DOCX / ZIP"] --> B["Ingest files<br/>src/ingest.js"]
    B --> C["Extract text<br/>scripts/extract.py"]
    C --> D["LLM + heuristic analysis<br/>src/analyse.js"]
    E["Prior fingerprints<br/>data/ram"] --> D
    D --> F["Score risk<br/>src/score.js"]
    F --> G["Generate report payload<br/>src/report.js"]
    G --> H["Create DOCX report<br/>scripts/generate_report.py"]
    H --> I["Professor review<br/>output/*.docx"]
    F --> J["Optional delivery<br/>SMTP / Telegram via OpenClaw"]
```

## Setup Check

Check local versions:

```bash
node -v
npm -v
python3 --version
```

Expected runtime:

- Node.js `>=22`
- Python 3 with packages from `requirements.txt`
- Valid `GROQ_API_KEY` in `.env`

Install dependencies if needed:

```bash
npm install
python3 -m pip install -r requirements.txt
```

Create `.env` from `.env.example`:

```bash
cp .env.example .env
```

Minimum demo config:

```env
GROQ_API_KEY=your_groq_api_key_here
ASSIGNMENT_LABEL=CS101 Essay Assignment
OUTPUT_DIR=./output
RAM_DIR=./data/ram
```

SMTP values are only needed for email delivery. For the hackathon demo, use `--no-email`.

## Best Live Demo Command

Use the included sample submissions:

```bash
node main.js --demo --no-email --assignment "Hackathon Demo"
```

Equivalent npm command:

```bash
npm test
```

Expected behavior:

- Loads files from `test-submissions/`
- Reuses prior fingerprints from `data/ram/` if available
- Runs similarity and AI-writing checks per submission
- Prints a risk summary in the terminal
- Generates a report in `output/integrity_report_<timestamp>.docx`

## Expected Terminal Output

The exact scores can vary because LLM reasoning is involved, but the output should look like this:

```text
============================================================
[shield] Academic Integrity Shield - Hackathon Demo
[shield] Processing: ./test-submissions
============================================================

[shield] Submissions loaded: Alice Johnson, Ben Carter, Clara Nguyen, ...
[shield] Fingerprints found in RAM: 9/9

--- INTEGRITY REPORT SUMMARY ---
✓ Alice Johnson                  Score:  10  [CLEAN]
✓ Ben Carter                     Score:  14  [CLEAN]
⚠ David Okafor                   Score:  47  [SUSPICIOUS]
✗ Frank Miller                   Score:  83  [FLAGGED]
     Verbatim match: Grace Lee (64% overlap)
     Structural match: Henry Patel
✗ Grace Lee                      Score:  78  [FLAGGED]
✗ Henry Patel                    Score:  81  [FLAGGED]
--------------------------------

[report] Generated: output/integrity_report_<timestamp>.docx
[shield] Email skipped (--no-email). Report at: output/integrity_report_<timestamp>.docx
[shield] Done. Report: output/integrity_report_<timestamp>.docx
```

Latest verified local artifact included in the repository:

```text
output/integrity_report_2026-05-07T10-36-10.docx
```

## Report Preview Talking Points

Open the generated Word report from `output/` and point to these sections:

| Report section | What to say |
| --- | --- |
| Cover page | "The output is formatted for a professor, not just a developer console." |
| Submission Summary | "Judges can see risk score, status, and primary concern at a glance." |
| Batch Statistics | "The instructor can triage the whole class quickly." |
| Evidence Blocks | "Flagged students include the evidence type, matched students, confidence, and observed passages." |
| Appendix | "Raw score breakdown keeps the system auditable." |

In the bundled demo set, call out:

- Frank Miller
- Grace Lee
- Henry Patel

These are the strongest demo cases because they show high-risk behavior and evidence-backed reporting.

## OpenClaw Demo Path

For Samsung PRISM / OpenClaw Phase 2, the project is also packaged as an OpenClaw skill:

```text
/Users/shreyasr/.openclaw/workspace/skills/integrity-shield/
```

Run the packaged skill demo:

```bash
cd ~/.openclaw/workspace/skills/integrity-shield
node skill-entry.js --demo --assignment "Hackathon Demo"
```

OpenClaw talking points:

- `SKILL.md` defines activation rules, accepted inputs, and output contract.
- `skill-entry.js` is the OpenClaw entry point.
- Telegram is configured as an OpenClaw channel for professor-facing interaction.
- The skill returns a report path as JSON so OpenClaw can deliver the `.docx` through the active channel.

Final story: "We built the integrity agent, then exposed it as an OpenClaw skill with Telegram delivery."

## Faster Backup Demo

The full sample set can take a few minutes because it makes multiple LLM calls. If time is tight, place 3-4 files in `uploads/` and run:

```bash
node main.js --batch-dir ./uploads --no-email --assignment "Hackathon Live Batch"
```

Recommended live batch:

- one clean submission
- one suspicious paraphrased submission
- one copied or strongly similar submission
- one AI-polished submission

## Presentation Flow

1. Start with the 30-second pitch.
2. Show `test-submissions/` so judges see the input batch.
3. Show `README.md` architecture diagram briefly.
4. Run the live demo command.
5. Explain the four signal families: verbatim, structural, AI-writing, metadata/history.
6. Open the generated report from `output/`.
7. Emphasize ethical framing: evidence-first, instructor-final.
8. Mention OpenClaw packaging and Telegram delivery as integration work.

## Docker Option

Build and run the watcher:

```bash
docker compose up --build
```

Then drop `.txt`, `.pdf`, `.docx`, or `.zip` files into `uploads/`.

## Troubleshooting

- `No API key found`: set `GROQ_API_KEY` in `.env`.
- `Connection error`: check internet access and Groq quota.
- `Python report generation failed`: run `python3 -m pip install -r requirements.txt`.
- No email sent: expected when using `--no-email`; configure SMTP only if delivery is part of the demo.
- Telegram connected but not replying: check `~/.openclaw/logs/gateway.err.log`.
- Telegram greeting does not trigger the skill: send files with intent words such as `plagiarism`, `integrity check`, `similarity`, or `AI-generated`.
- Groq `413 Request too large`: send `/new` in Telegram to reset the bloated OpenClaw session.
- Repeated flag counts increase between runs because `data/ram` stores history.

## Security Note

Never commit `.env` or real API keys. If a real key was shared or committed, rotate it before presenting or publishing the project.
