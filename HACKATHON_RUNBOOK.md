# Academic Integrity Shield Hackathon Runbook

## What It Does

Academic Integrity Shield is a CLI agent that reviews a batch of student submissions and produces a professor-ready `.docx` integrity report.

It checks four signals:

- Verbatim similarity between submissions.
- Structural similarity, such as shared argument flow with different wording.
- AI-generation likelihood using writing-style heuristics and prior fingerprints.
- Metadata anomalies, such as suspiciously close file timestamps.

Final output is a 0-100 risk score per student:

- `0-30`: clean
- `31-69`: suspicious
- `70-100`: flagged

## Samsung PRISM / OpenClaw Positioning

For the Samsung PRISM OpenClaw Phase 2 submission, this project is not only a standalone CLI. It has also been packaged as an OpenClaw skill at:

```text
/Users/shreyasr/.openclaw/workspace/skills/integrity-shield/
```

OpenClaw usage in the submission:

- `SKILL.md` defines activation rules, accepted inputs, and the output contract.
- `skill-entry.js` is the OpenClaw entry point.
- The OpenClaw gateway is configured in `~/.openclaw/openclaw.json`.
- Telegram is configured as an OpenClaw channel for professor-facing interaction.
- The skill returns a report path as JSON so OpenClaw can deliver the `.docx` through the active channel.

This means the final story should be: "We built the integrity agent, then exposed it as an OpenClaw skill with Telegram delivery."

## Architecture

- `main.js`: CLI entry point and orchestration.
- `src/ingest.js`: loads `.txt`, `.pdf`, `.docx`, and `.zip` submissions.
- `src/analyse.js`: calls Groq LLM checks for verbatim, structural, and AI-generation signals.
- `src/score.js`: combines signal scores and metadata anomalies.
- `src/memory.js`: stores durable fingerprints and history in `data/ram`.
- `src/report.js`: writes a JSON payload and calls the Python report generator.
- `scripts/generate_report.py`: creates the final `.docx` report.
- `src/deliver.js`: optionally emails the report with SMTP.

## Setup Check

Required local versions:

```bash
node -v
npm -v
python3 --version
```

This project expects Node `>=22`. Python needs the packages in `requirements.txt`.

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

```bash
GROQ_API_KEY=your_groq_api_key_here
ASSIGNMENT_LABEL=CS101 Essay Assignment
OUTPUT_DIR=./output
RAM_DIR=./data/ram
```

SMTP values are only needed for email delivery. For a hackathon demo, use `--no-email`.

## Run The Demo

Use the included sample submissions:

```bash
npm test
```

Equivalent command:

```bash
node main.js --demo --no-email
```

OpenClaw packaged skill demo:

```bash
cd ~/.openclaw/workspace/skills/integrity-shield
node skill-entry.js --demo --assignment "Hackathon Demo"
```

Expected behavior:

- Loads 9 files from `test-submissions/`.
- Finds prior fingerprints in `data/ram/`.
- Runs 3 LLM checks per submission.
- Prints a terminal summary with clean and flagged students.
- Generates a report in `output/integrity_report_<timestamp>.docx`.

Latest verified run on this machine:

- Command: `npm test`
- Result: passed
- Report: `output/integrity_report_2026-05-07T08-47-33.docx`
- Flagged in demo: Frank Miller, Grace Lee, Henry Patel

## Presentation Flow

1. Open with the problem: professors receive many submissions and need evidence-first triage, not automatic accusations.
2. Show the folder of mixed student submissions.
3. Show the OpenClaw skill folder and `SKILL.md` to prove OpenClaw integration.
4. Run `npm test`, the packaged skill demo, or show a pre-run terminal output if time is tight.
5. Point out the four signal types and the 0-100 risk score.
6. Open the generated Word report from `output/`.
7. Emphasize that the report gives evidence blocks and leaves final judgment to the professor.

## Good Live Demo Command

```bash
node main.js --demo --no-email --assignment "Hackathon Demo"
```

The full 9-submission demo can take a few minutes because it makes 27 LLM calls. For a faster live run, place 3-4 files in `uploads/` and run:

```bash
node main.js --batch-dir ./uploads --no-email --assignment "Hackathon Live Batch"
```

## Docker Option

Build and run the watcher:

```bash
docker compose up --build
```

Then drop `.txt`, `.pdf`, `.docx`, or `.zip` files into `uploads/`.

## Troubleshooting

- `No API key found`: set `GROQ_API_KEY` in `.env`.
- `Connection error`: check internet access and Groq quota.
- Telegram connected but not replying: check `~/.openclaw/logs/gateway.err.log`.
- Groq `413 Request too large`: send `/new` in Telegram to reset the bloated OpenClaw session.
- Anthropic fallback billing error: enable extra usage or add credits at `claude.ai/settings/usage`.
- `Python report generation failed`: run `python3 -m pip install -r requirements.txt`.
- No email sent: expected when using `--no-email`; configure SMTP only if delivery is part of the demo.
- Repeated flagged counts increase between runs because `data/ram` stores history.

## Security Note

Never commit `.env` or real API keys. If a real key was shared or committed, rotate it before presenting or publishing the project.
