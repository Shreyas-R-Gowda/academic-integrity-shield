# HEARTBEAT.md — Academic Integrity Shield Agent Triggers

## Trigger: File Upload Event

```yaml
trigger:
  type: file_watch
  watch_directory: ./uploads
  events:
    - file_created
    - file_modified
  file_patterns:
    - "*.pdf"
    - "*.docx"
    - "*.txt"
    - "*.zip"
  debounce_ms: 3000   # wait 3s after last file lands before firing
  batch: true          # collect all files dropped in debounce window and process together

on_trigger:
  run: node main.js --batch-dir ./uploads
  timeout_minutes: 30
  on_complete:
    - clear_uploads_dir: true
    - emit: integrity_report_ready
```

## Trigger: Manual CLI Run

```yaml
trigger:
  type: cli
  command: node main.js

flags:
  --batch-dir <path>     : process all files in directory
  --file <path>          : process single file
  --assignment <label>   : override assignment label
  --email <address>      : override professor email
  --no-email             : skip email delivery, write report to ./output/
  --demo                 : run with test-submissions/ directory
```

## Trigger: Scheduled Integrity Sweep

```yaml
trigger:
  type: cron
  schedule: "0 22 * * *"   # 10 PM daily
  run: node main.js --batch-dir ./uploads --assignment "Daily Sweep"
  condition: uploads_dir_not_empty
```

## Heartbeat Health Check

```yaml
heartbeat:
  interval_seconds: 60
  checks:
    - uploads_dir_accessible: true
    - ram_dir_accessible: true
    - claude_api_reachable: true
  on_failure:
    notify: stderr
    halt: false
```

## RAM (Durable Cognitive Memory) Keys

The agent writes and reads the following keys from OpenClaw Durable RAM:

| Key Pattern                        | Type   | TTL       | Description |
|------------------------------------|--------|-----------|-------------|
| `fingerprint:{studentId}`          | JSON   | permanent | Writing style fingerprint |
| `history:{studentId}`              | Array  | permanent | Submission history (score, date, assignment) |
| `assignment:{assignmentLabel}`     | Object | 30 days   | Aggregate assignment results |
| `flagged:{studentId}`              | Number | permanent | Total flag count (repeat offender tracking) |
