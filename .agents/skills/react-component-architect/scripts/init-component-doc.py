#!/usr/bin/env python3
"""Create a per-component design record without overwriting existing work."""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path


def valid_component_name(name: str) -> bool:
    return bool(re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,79}", name))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("component", help="Component name, e.g. TransferDrawer")
    parser.add_argument("--root", default=".", help="Project root (default: current directory)")
    args = parser.parse_args()

    if not valid_component_name(args.component):
        parser.error("component must start with a letter and contain only letters, digits, '_' or '-' (max 80 chars)")

    root = Path(args.root).expanduser().resolve()
    template = Path(__file__).resolve().parents[1] / "assets" / "templates" / "design.md"
    if not root.is_dir():
        print(f"ERROR: project root does not exist: {root}", file=sys.stderr)
        return 2
    if not template.is_file():
        print(f"ERROR: bundled template not found: {template}", file=sys.stderr)
        return 2

    target_dir = root / "docs" / "component-design" / args.component
    target = target_dir / "design.md"
    if target.exists():
        print(f"REFUSED: design record already exists; nothing overwritten: {target}", file=sys.stderr)
        return 1

    target_dir.mkdir(parents=True, exist_ok=True)
    content = template.read_text(encoding="utf-8").replace("<ComponentName>", args.component)
    target.write_text(content, encoding="utf-8")
    print(f"Created: {target}")
    print("Next: fill confirmed requirements and decisions; do not treat placeholders as approved design.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
