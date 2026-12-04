#!/usr/bin/env python3
"""Write the Reversa Docs module inventory for a project directory."""

import argparse
import ast
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import tokenize


LANG_BY_EXT = {
    ".py": "python",
    ".js": "js", ".mjs": "js", ".cjs": "js",
    ".ts": "ts", ".tsx": "ts",
    ".go": "go", ".java": "java",
}
IGNORED_DIRS = {
    ".git", ".reversa", ".agents", ".claude", ".kiro", "_reversa_docs", "_reversa_sdd",
    "node_modules", "dist", "build", "__pycache__", ".venv", "venv", ".tmp-mkdocs-site",
}
DECISIONS = (ast.If, ast.IfExp, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler)
MATCH_CASE = getattr(ast, "match_case", ())


def parse_python(path):
    with tokenize.open(path) as file:
        source = file.read()
    return source, ast.parse(source, filename=str(path))


def complexity(tree):
    score = 1
    for node in ast.walk(tree):
        if isinstance(node, DECISIONS):
            score += 1
        elif isinstance(node, ast.BoolOp):
            score += len(node.values) - 1
        elif isinstance(node, ast.comprehension):
            score += 1 + len(node.ifs)
        elif isinstance(node, MATCH_CASE):
            if node.guard or not (isinstance(node.pattern, ast.MatchAs) and node.pattern.pattern is None):
                score += 1
    return score


def raise_walk_error(error):
    raise error


def walk_modules(root):
    for dirpath, dirs, names in os.walk(root, onerror=raise_walk_error):
        directory = Path(dirpath)
        dirs[:] = sorted(d for d in dirs if d not in IGNORED_DIRS and not (directory / d).is_symlink())
        for name in sorted(names):
            path = directory / name
            language = LANG_BY_EXT.get(path.suffix.lower())
            if language is None or path.is_symlink() or not path.is_file():
                continue
            facts = {
                "id": path.relative_to(root).as_posix(), "name": path.stem,
                "folder": directory.relative_to(root).as_posix(), "language": language,
            }
            if language == "python":
                source, tree = parse_python(path)
                facts["complexity"] = complexity(tree)
                facts["loc"] = sum(bool(line.strip()) for line in source.splitlines())
            else:
                with path.open(encoding="utf-8", errors="replace") as file:
                    facts["loc"] = sum(bool(line.strip()) for line in file)
            yield facts


def write_document(path, **fields):
    data = {"schemaVersion": 1, "generatedAt": datetime.now(timezone.utc).isoformat(), **fields}
    content = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=".")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    root = Path(args.root).resolve()
    if not root.is_dir():
        parser.exit(1, f"Missing source directory: {root}\n")
    try:
        modules = sorted(walk_modules(root), key=lambda item: item["id"])
        if not modules:
            parser.exit(3, f"Unsupported input: no supported source files in {root}\n")
        write_document(args.out, rootPath=str(root), modules=modules)
    except (OSError, UnicodeError, SyntaxError) as error:
        parser.exit(1, f"Module extraction failed: {error}\n")


if __name__ == "__main__":
    main()
