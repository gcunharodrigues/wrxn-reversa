#!/usr/bin/env python3
"""Extract internal Python dependencies from a Reversa module inventory."""

import argparse
import ast
import json
import sys
from pathlib import Path, PurePosixPath

# Do not leave unmanaged bytecode beside installed skill scripts.
sys.dont_write_bytecode = True
from extract_modules import parse_python, write_document


def inventory(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or data.get("schemaVersion") != 1 or not isinstance(data.get("modules"), list):
        raise ValueError("Expected a version 1 modules.json inventory")
    modules = {}
    for row in data["modules"]:
        if not isinstance(row, dict) or not isinstance(row.get("id"), str) or not isinstance(row.get("language"), str):
            raise ValueError("Each module must have an id and language")
        identifier = row["id"]
        name = PurePosixPath(identifier)
        if (not name.parts or name.is_absolute() or ".." in name.parts or name.as_posix() != identifier
                or any(mark in identifier for mark in ('\\', ':', '\0')) or identifier in modules):
            raise ValueError(f"Invalid or duplicate module id: {identifier!r}")
        modules[identifier] = row["language"]
    return modules


def python_name(identifier):
    path = PurePosixPath(identifier)
    if path.stem == "__init__":
        return path.parts[:-1]
    return (*path.parts[:-1], path.stem)


def references(tree, package, by_name):
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                target = by_name.get(alias.name)
                if target:
                    yield target
        elif isinstance(node, ast.ImportFrom):
            if node.level > len(package):
                continue
            prefix = package[:len(package) + 1 - node.level] if node.level else ()
            names = (*prefix, node.module) if node.module else prefix
            module = ".".join(names)
            for alias in node.names:
                target = by_name.get(f"{module}.{alias.name}") or by_name.get(module)
                if target:
                    yield target


def cyclic_components(graph):
    """Return sorted strongly connected components that contain a cycle."""
    reverse = {node: set() for node in graph}
    for node, targets in graph.items():
        for target in targets:
            reverse[target].add(node)

    finished, visited = [], set()
    for start in graph:
        if start in visited:
            continue
        visited.add(start)
        stack = [(start, iter(graph[start]))]
        while stack:
            node, targets = stack[-1]
            target = next(targets, None)
            if target is None:
                finished.append(node)
                stack.pop()
            elif target not in visited:
                visited.add(target)
                stack.append((target, iter(graph[target])))

    cycles = []
    visited.clear()
    for start in reversed(finished):
        if start in visited:
            continue
        component, pending = [], [start]
        visited.add(start)
        while pending:
            node = pending.pop()
            component.append(node)
            for parent in reverse[node] - visited:
                visited.add(parent)
                pending.append(parent)
        if len(component) > 1 or start in graph[start]:
            cycles.append(sorted(component))
    return sorted(cycles)


def extract(root, modules, sources):
    by_name = {}
    for identifier in sources:
        parts = python_name(identifier)
        if parts and all(part.isidentifier() for part in parts):
            name = ".".join(parts)
            # A package directory takes precedence over a module of the same name.
            if name not in by_name or PurePosixPath(identifier).name == "__init__.py":
                by_name[name] = identifier
    graph = {}
    for identifier in sources:
        source = root / identifier
        if source.suffix != ".py" or source.resolve() != source or not source.is_file():
            raise ValueError(f"Missing or unsafe Python module: {identifier}")
        _, tree = parse_python(source)
        package = PurePosixPath(identifier).parts[:-1]
        graph[identifier] = set(references(tree, package, by_name))
    return {
        "nodes": [{"id": identifier} for identifier in sorted(modules)],
        "edges": [{"source": key, "target": target} for key in sorted(graph) for target in sorted(graph[key])],
        "cycles": cyclic_components(graph),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=".")
    parser.add_argument("--modules", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    root = Path(args.root).resolve()
    if not root.is_dir():
        parser.exit(1, f"Missing source directory: {root}\n")
    try:
        modules = inventory(args.modules)
        sources = sorted(identifier for identifier, language in modules.items() if language == "python")
        if not sources:
            parser.exit(3, f"Unsupported dependency input: no Python modules in {args.modules}\n")
        write_document(args.out, **extract(root, modules, sources))
    except (OSError, ValueError, SyntaxError) as error:
        parser.exit(1, f"Dependency extraction failed: {error}\n")


if __name__ == "__main__":
    main()
