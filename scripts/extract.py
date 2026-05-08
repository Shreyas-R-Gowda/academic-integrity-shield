#!/usr/bin/env python3
"""
Text and metadata extraction from PDF and DOCX files.
Called by ingest.js: python3 scripts/extract.py <filepath>
Prints JSON to stdout.
"""

import sys
import json
import os


def extract_pdf(path):
    try:
        import pdfplumber
        text_parts = []
        meta = {}
        with pdfplumber.open(path) as pdf:
            if pdf.metadata:
                raw = pdf.metadata
                if raw.get("CreationDate"):
                    meta["pdf_created"] = raw["CreationDate"]
                if raw.get("ModDate"):
                    meta["pdf_modified"] = raw["ModDate"]
            for page in pdf.pages:
                t = page.extract_text()
                if t:
                    text_parts.append(t)
        return "\n".join(text_parts), meta
    except ImportError:
        pass

    # Fallback: PyMuPDF
    import fitz
    doc = fitz.open(path)
    meta = {}
    raw_meta = doc.metadata
    if raw_meta.get("creationDate"):
        meta["pdf_created"] = raw_meta["creationDate"]
    if raw_meta.get("modDate"):
        meta["pdf_modified"] = raw_meta["modDate"]
    text_parts = []
    for page in doc:
        text_parts.append(page.get_text())
    return "\n".join(text_parts), meta


def extract_docx(path):
    from docx import Document
    doc = Document(path)
    text = "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    meta = {}
    core = doc.core_properties
    if core.created:
        meta["docx_created"] = core.created.isoformat()
    if core.modified:
        meta["docx_modified"] = core.modified.isoformat()
    return text, meta


def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No file path provided"}))
        sys.exit(1)

    path = sys.argv[1]
    ext = os.path.splitext(path)[1].lower()

    try:
        if ext == ".pdf":
            text, meta = extract_pdf(path)
        elif ext == ".docx":
            text, meta = extract_docx(path)
        else:
            print(json.dumps({"error": f"Unsupported extension: {ext}"}))
            sys.exit(1)

        print(json.dumps({"text": text, "meta": meta}))
    except Exception as e:
        print(json.dumps({"error": str(e), "text": "", "meta": {}}))
        sys.exit(1)


if __name__ == "__main__":
    main()
