#!/usr/bin/env python3
"""
Generate a .docx Academic Integrity Shield report.
Called by report.js: python3 scripts/generate_report.py <payload_json_path>
"""

import sys
import json
from datetime import datetime
from docx import Document
from docx.shared import Pt, RGBColor, Inches, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement


# ── Colour palette ────────────────────────────────────────────────────────────

COLOURS = {
    "clean":      RGBColor(0x27, 0xAE, 0x60),   # green
    "suspicious": RGBColor(0xE6, 0x7E, 0x22),   # amber
    "flagged":    RGBColor(0xC0, 0x39, 0x2B),   # red
    "header_bg":  "1F3864",
    "header_fg":  RGBColor(0xFF, 0xFF, 0xFF),
    "row_alt":    "F2F2F2",
    "title":      RGBColor(0x1F, 0x38, 0x64),
}

STATUS_LABEL = {
    "clean":      "✓ CLEAN",
    "suspicious": "⚠ SUSPICIOUS",
    "flagged":    "✗ FLAGGED",
}


# ── Helpers ───────────────────────────────────────────────────────────────────

def set_cell_bg(cell, hex_colour):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_colour)
    tcPr.append(shd)


def cell_text(cell, text, bold=False, colour=None, size=10, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.text = ""
    p = cell.paragraphs[0]
    p.alignment = align
    run = p.add_run(str(text))
    run.bold = bold
    run.font.size = Pt(size)
    if colour:
        run.font.color.rgb = colour


def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    run = p.runs[0] if p.runs else p.add_run(text)
    run.font.color.rgb = COLOURS["title"]
    return p


def add_spacer(doc, lines=1):
    for _ in range(lines):
        doc.add_paragraph()


# ── Cover page ────────────────────────────────────────────────────────────────

def build_cover(doc, payload):
    doc.add_paragraph()
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = title.add_run("ACADEMIC INTEGRITY SHIELD")
    r.bold = True
    r.font.size = Pt(22)
    r.font.color.rgb = COLOURS["title"]

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r2 = sub.add_run("Integrity Analysis Report")
    r2.font.size = Pt(14)
    r2.font.color.rgb = RGBColor(0x55, 0x55, 0x55)

    add_spacer(doc)

    info = doc.add_paragraph()
    info.alignment = WD_ALIGN_PARAGRAPH.CENTER
    generated = datetime.fromisoformat(payload["generatedAt"]).strftime("%d %B %Y, %H:%M UTC")
    info.add_run(f"Assignment: {payload['assignmentLabel']}\nGenerated: {generated}")

    doc.add_page_break()


# ── Summary table ─────────────────────────────────────────────────────────────

def build_summary_table(doc, results):
    add_heading(doc, "1. Submission Summary", level=1)

    results_sorted = sorted(results, key=lambda r: r["riskScore"], reverse=True)

    table = doc.add_table(rows=1, cols=5)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Column widths
    widths = [Cm(5.5), Cm(4.5), Cm(2.5), Cm(3.5), Cm(5.5)]
    headers = ["Student Name", "File", "Risk Score", "Status", "Primary Concern"]

    hdr_cells = table.rows[0].cells
    for i, (cell, header) in enumerate(zip(hdr_cells, headers)):
        set_cell_bg(cell, COLOURS["header_bg"])
        cell_text(cell, header, bold=True, colour=COLOURS["header_fg"],
                  size=10, align=WD_ALIGN_PARAGRAPH.CENTER)

    for idx, r in enumerate(results_sorted):
        row_cells = table.add_row().cells
        colour = COLOURS[r["status"]]
        bg = COLOURS["row_alt"] if idx % 2 == 0 else "FFFFFF"

        primary = _primary_concern(r)

        values = [r["studentName"], r["filename"], r["riskScore"],
                  STATUS_LABEL[r["status"]], primary]
        for i, (cell, val) in enumerate(zip(row_cells, values)):
            set_cell_bg(cell, bg)
            is_status = (i == 3)
            cell_text(cell, val,
                      bold=is_status,
                      colour=colour if is_status else None,
                      size=9,
                      align=WD_ALIGN_PARAGRAPH.CENTER if i in (2, 3) else WD_ALIGN_PARAGRAPH.LEFT)

    add_spacer(doc)


def _primary_concern(r):
    concerns = []
    if r["verbatim"].get("overlapPercent", 0) >= 40:
        concerns.append(f"Verbatim {r['verbatim']['overlapPercent']}%")
    if r["structural"].get("structuralMatchScore", 0) >= 60:
        concerns.append("Structural match")
    if r["aiGen"].get("aiLikelihoodScore", 0) >= 50:
        concerns.append(f"AI-generated {r['aiGen']['aiLikelihoodScore']}%")
    if r["metaAnomaly"].get("anomalies"):
        concerns.append("Metadata anomaly")
    return "; ".join(concerns) if concerns else "—"


# ── Statistics block ──────────────────────────────────────────────────────────

def build_stats(doc, results):
    add_heading(doc, "2. Batch Statistics", level=1)

    flagged = [r for r in results if r["status"] == "flagged"]
    suspicious = [r for r in results if r["status"] == "suspicious"]
    clean = [r for r in results if r["status"] == "clean"]

    p = doc.add_paragraph()
    stats = [
        ("Total submissions", len(results)),
        ("Flagged (score 70–100)", len(flagged)),
        ("Suspicious (score 31–69)", len(suspicious)),
        ("Clean (score 0–30)", len(clean)),
    ]
    for label, val in stats:
        r = p.add_run(f"{label}: ")
        r.bold = True
        p.add_run(f"{val}\n")

    add_spacer(doc)


# ── Per-submission evidence blocks ────────────────────────────────────────────

def build_evidence_blocks(doc, results, histories):
    flagged_or_suspicious = [r for r in results if r["status"] in ("flagged", "suspicious")]
    if not flagged_or_suspicious:
        add_heading(doc, "3. Evidence Blocks", level=1)
        doc.add_paragraph("No flagged or suspicious submissions detected.")
        return

    add_heading(doc, "3. Evidence Blocks (Flagged & Suspicious)", level=1)

    for r in sorted(flagged_or_suspicious, key=lambda x: x["riskScore"], reverse=True):
        _build_single_evidence(doc, r, histories.get(r["studentName"], {}))
        add_spacer(doc)


def _build_single_evidence(doc, r, history):
    colour = COLOURS[r["status"]]

    heading = doc.add_heading(level=2)
    heading.clear()
    run = heading.add_run(
        f"{STATUS_LABEL[r['status']]}  |  {r['studentName']}  |  Score: {r['riskScore']}/100"
    )
    run.font.color.rgb = colour
    run.font.size = Pt(13)

    # Repeat offender note
    flag_count = history.get("flagCount", 0)
    if flag_count >= 2:
        note = doc.add_paragraph()
        nr = note.add_run(f"⚠  REPEAT OFFENDER — flagged {flag_count} time(s) across submissions")
        nr.bold = True
        nr.font.color.rgb = COLOURS["flagged"]

    # Evidence table
    evidence_rows = []

    # Verbatim
    for ev in r["verbatim"].get("evidence", []):
        evidence_rows.append({
            "check": "Verbatim Similarity",
            "detail": f"Matched: {ev.get('matchedStudent','?')} — Confidence: {ev.get('confidence','?')}%",
            "passage": ev.get("passage", ""),
        })

    # Structural
    for ev in r["structural"].get("evidence", []):
        evidence_rows.append({
            "check": "Structural Similarity",
            "detail": f"Matched: {ev.get('matchedStudent','?')} — Confidence: {ev.get('confidence','?')}%",
            "passage": ev.get("observation", ""),
        })

    # AI-Gen
    if r["aiGen"].get("aiLikelihoodScore", 0) >= 50:
        flags = r["aiGen"].get("flags", [])
        evidence_rows.append({
            "check": "AI-Generation",
            "detail": f"Likelihood: {r['aiGen']['aiLikelihoodScore']}% | TTR: {r['aiGen'].get('ttr','?')} | Grammar: {r['aiGen'].get('grammarPerfection','?')}",
            "passage": r["aiGen"].get("reasoning", "") + (("\n• " + "\n• ".join(flags)) if flags else ""),
        })

    # Metadata
    for anomaly in r["metaAnomaly"].get("anomalies", []):
        evidence_rows.append({
            "check": "Metadata Anomaly",
            "detail": anomaly.get("type", "").replace("_", " ").title(),
            "passage": anomaly.get("description", ""),
        })

    if evidence_rows:
        tbl = doc.add_table(rows=1, cols=3)
        tbl.style = "Table Grid"
        hdrs = ["Check Type", "Detail", "Evidence / Passage"]
        for i, (cell, hdr) in enumerate(zip(tbl.rows[0].cells, hdrs)):
            set_cell_bg(cell, COLOURS["header_bg"])
            cell_text(cell, hdr, bold=True, colour=COLOURS["header_fg"], size=9)

        for idx, ev_row in enumerate(evidence_rows):
            row = tbl.add_row().cells
            bg = COLOURS["row_alt"] if idx % 2 == 0 else "FFFFFF"
            for i, (cell, val) in enumerate(zip(row, [ev_row["check"], ev_row["detail"], ev_row["passage"]])):
                set_cell_bg(cell, bg)
                cell_text(cell, val[:400] if val else "—", size=8)
    else:
        doc.add_paragraph("No specific evidence passages captured.")

    # Prior history
    hist = history.get("history", [])
    if len(hist) > 1:
        p = doc.add_paragraph()
        r2 = p.add_run("Submission history: ")
        r2.bold = True
        for h in hist[:-1]:
            p.add_run(f"{h['assignment']} ({h['date'][:10]}) → {h['status']} (score {h['score']})  ")


# ── Appendix: all scores ──────────────────────────────────────────────────────

def build_appendix(doc, results):
    doc.add_page_break()
    add_heading(doc, "Appendix: Raw Score Breakdown", level=1)

    table = doc.add_table(rows=1, cols=6)
    table.style = "Table Grid"
    headers = ["Student", "Verbatim", "Structural", "AI-Gen", "Metadata", "Total"]
    for cell, h in zip(table.rows[0].cells, headers):
        set_cell_bg(cell, COLOURS["header_bg"])
        cell_text(cell, h, bold=True, colour=COLOURS["header_fg"], size=9,
                  align=WD_ALIGN_PARAGRAPH.CENTER)

    for idx, r in enumerate(sorted(results, key=lambda x: x["riskScore"], reverse=True)):
        row = table.add_row().cells
        bg = COLOURS["row_alt"] if idx % 2 == 0 else "FFFFFF"
        values = [
            r["studentName"],
            r["verbatim"].get("rawScore", 0),
            r["structural"].get("rawScore", 0),
            r["aiGen"].get("rawScore", 0),
            r["metaAnomaly"].get("rawScore", 0),
            r["riskScore"],
        ]
        for i, (cell, val) in enumerate(zip(row, values)):
            set_cell_bg(cell, bg)
            cell_text(cell, val, size=9,
                      colour=COLOURS[r["status"]] if i == 5 else None,
                      bold=(i == 5),
                      align=WD_ALIGN_PARAGRAPH.CENTER if i > 0 else WD_ALIGN_PARAGRAPH.LEFT)


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) < 2:
        print("Usage: generate_report.py <payload_json_path>")
        sys.exit(1)

    with open(sys.argv[1], "r", encoding="utf-8") as f:
        payload = json.load(f)

    results = payload["results"]
    histories = payload.get("histories", {})
    report_path = payload["reportPath"]

    doc = Document()

    # Page margins
    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.5)

    build_cover(doc, payload)
    build_summary_table(doc, results)
    build_stats(doc, results)
    build_evidence_blocks(doc, results, histories)
    build_appendix(doc, results)

    doc.save(report_path)
    print(f"Report saved: {report_path}")


if __name__ == "__main__":
    main()
