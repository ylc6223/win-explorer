#!/usr/bin/env python3
"""Check structural completeness of a component design record (not design quality)."""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

REQUIRED_SECTIONS = [
    "Purpose",
    "Scope and non-goals",
    "Requirements",
    "Consumers and component boundary",
    "State model",
    "Data and event flow",
    "Public API",
    "Interaction and edge cases",
    "Alternatives and trade-offs",
    "Decision log",
    "Implementation and verification",
    "Evolution notes",
]
PLACEHOLDER_PATTERNS = [
    ("component-name placeholder", r"<ComponentName>"),
    ("usage example placeholder", r"Add the intended consumer-facing usage here"),
    ("public types placeholder", r"Add public types after the API is agreed"),
    ("purpose prompt placeholder", r"What user or consumer outcome does this component provide\?"),
    ("empty state table row", r"\|\s*\|\s*\|\s*\|\s*\|\s*\|"),
]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--component", help="Component folder name under docs/component-design")
    group.add_argument("--file", help="Path to a design.md file")
    parser.add_argument("--root", default=".", help="Project root when --component is used")
    parser.add_argument("--strict", action="store_true", help="Return non-zero when placeholders remain")
    args = parser.parse_args()

    if args.file:
        path = Path(args.file).expanduser().resolve()
    else:
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,79}", args.component):
            parser.error("invalid component name")
        path = Path(args.root).expanduser().resolve() / "docs" / "component-design" / args.component / "design.md"

    if not path.is_file():
        print(f"ERROR: design record not found: {path}", file=sys.stderr)
        return 2

    content = path.read_text(encoding="utf-8")
    missing = [section for section in REQUIRED_SECTIONS if not re.search(rf"^##\s+.*{re.escape(section)}", content, re.MULTILINE | re.IGNORECASE)]
    placeholders = [label for label, pattern in PLACEHOLDER_PATTERNS if re.search(pattern, content, re.IGNORECASE)]

    print(f"Design record: {path}")
    if missing:
        print("MISSING SECTIONS:")
        for item in missing:
            print(f"  - {item}")
    else:
        print("PASS: all required sections are present")

    if placeholders:
        print("PLACEHOLDERS / EMPTY STRUCTURES:")
        for item in placeholders:
            print(f"  - {item}")
    else:
        print("PASS: no known template placeholders detected")

    if missing or (args.strict and placeholders):
        return 1
    if placeholders:
        print("NOTE: structural check passed, but review remaining placeholders before treating the record as complete.")
    print("NOTE: this script checks document structure only; it cannot judge architecture correctness or requirement completeness.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
