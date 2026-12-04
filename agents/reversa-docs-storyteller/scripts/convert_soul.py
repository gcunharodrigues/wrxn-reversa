#!/usr/bin/env python3
"""
convert_soul.py — Converte <output_folder>/soul.md em soul.json estruturado.

Read explicit glossary terms and preserve the section structure.

Uso:
    python convert_soul.py --src <output_folder>/soul.md \
                           --out _reversa_docs/assets/data/soul.json
"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except AttributeError:
        pass


def split_sections(text: str):
    sections = {}
    current = None
    buffer = []
    for line in text.splitlines():
        heading = re.match(r"^##\s+(.+)$", line)
        if heading:
            if current:
                sections[current] = "\n".join(buffer).strip()
            current = heading.group(1).strip()
            buffer = []
        else:
            buffer.append(line)
    if current:
        sections[current] = "\n".join(buffer).strip()
    return sections


def glossary_terms(sections):
    terms = {}
    heading = re.compile(r"^(?:\d+\.\s*)?(?:glossário|glossary|glosario)\b", re.I)
    entry = re.compile(r"^\s*(?:[-*]\s+)?\*\*([^*]+?)\*\*\s*[:—–-]\s*(\S.*)$")
    for title, content in sections.items():
        if not heading.match(title):
            continue
        for line in content.splitlines():
            match = entry.fullmatch(line)
            if match:
                term, definition = (part.strip() for part in match.groups())
                if term:
                    terms.setdefault(term.casefold(), {"term": term, "definition": definition})
    return list(terms.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--src", required=True, help="Caminho para <output_folder>/soul.md")
    parser.add_argument("--out", required=True, help="Caminho de saída do soul.json")
    args = parser.parse_args()

    src = Path(args.src)
    try:
        sections = split_sections(src.read_text(encoding="utf-8"))
    except (OSError, UnicodeError) as error:
        parser.exit(1, f"Soul extraction failed: {error}\n")

    out = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "sections": sections,
        "concepts": glossary_terms(sections),
    }

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"OK: {len(sections)} seções em {out_path}")


if __name__ == "__main__":
    main()
