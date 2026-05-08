# AI Disclosure

## Overview

This project uses AI in two distinct ways:

1. as part of the product itself
2. as a development aid during implementation and documentation

## AI Used in the Product

Academic Integrity Shield uses LLM-based analysis to help review student submissions for potential academic misconduct.

The system uses AI for:

- verbatim similarity analysis across submissions
- structural similarity analysis across rewritten but semantically similar work
- AI-generated writing likelihood estimation
- evidence-assisted risk scoring for integrity review

The generated output is an assistive report for faculty. It is not intended to serve as an automatic final verdict. Human review is required before any academic action is taken.

## AI Used During Development

AI assistance was used during development for:

- coding support and implementation acceleration
- debugging and setup help
- packaging the project as an OpenClaw skill
- refining documentation and submission materials

The team reviewed, tested, and curated the final code, architecture, workflow, and submission content.

## Human Responsibility

Final responsibility for:

- project design
- integration choices
- evaluation logic
- testing
- documentation
- submission quality

remains with the team.

## Limitations

This system may produce false positives or false negatives. Similar writing patterns, shared templates, and highly polished original work may affect risk estimates. The tool is designed to support educator review, not replace it.
