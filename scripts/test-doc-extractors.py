#!/usr/bin/env python3
"""Exercise the installed Mapper and Storyteller script contracts."""

import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest


SKILLS = Path(os.environ.get("REVERSA_TEST_SKILLS", Path(__file__).resolve().parents[1] / "agents")).resolve()
MAPPER = SKILLS / "reversa-docs-mapper/scripts"
SOUL = SKILLS / "reversa-docs-storyteller/scripts/convert_soul.py"


class DocumentationExtractors(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.modules = self.root / "output/modules.json"
        self.deps = self.root / "output/deps.json"

    def add(self, relative, text):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def run_script(self, script, *args, code=0):
        done = subprocess.run([sys.executable, script, *args], capture_output=True, text=True, cwd=self.root, timeout=5)
        self.assertEqual(done.returncode, code, done.stderr)
        return done.stderr

    def create_graph(self):
        self.run_script(MAPPER / "extract_modules.py", "--root", self.root, "--out", self.modules)
        self.run_script(MAPPER / "extract_deps.py", "--modules", self.modules, "--out", self.deps)
        return json.loads(self.deps.read_bytes())

    def test_internal_imports_cycles_and_module_facts(self):
        self.add("pkg/__init__.py", "")
        self.add("pkg/a.py", "from . import b\nif True and True:\n    print(b)\n")
        self.add("pkg/b.py", "import pkg.a\nimport sys\n")
        self.add("isolated.py", "print('isolated')\n")
        self.add("widget.js", "export const x = 3;\n")
        self.add(".agents/skills/helper.py", "???\n")
        data = self.create_graph()
        self.assertEqual(data["edges"], [
            {"source": "pkg/a.py", "target": "pkg/b.py"},
            {"source": "pkg/b.py", "target": "pkg/a.py"},
        ])
        self.assertEqual(data["cycles"], [["pkg/a.py", "pkg/b.py"]])
        self.assertIn({"id": "isolated.py"}, data["nodes"])
        modules = {row["id"]: row for row in json.loads(self.modules.read_bytes())["modules"]}
        self.assertEqual(modules["pkg/a.py"]["complexity"], 3)
        self.assertEqual(modules["pkg/a.py"]["loc"], 3)
        self.assertNotIn("complexity", modules["widget.js"])

    def test_valid_empty_is_not_unsupported_or_missing(self):
        source = self.add("standalone.py", "import sys\n")
        data = self.create_graph()
        self.assertEqual(data["edges"], [])
        previous = self.deps.read_bytes()
        source.unlink()
        note = self.run_script(MAPPER / "extract_deps.py", "--modules", self.modules, "--out", self.deps, code=1)
        self.assertIn("Missing or unsafe Python module", note)
        self.add("widget.js", "export const x = 3;\n")
        self.run_script(MAPPER / "extract_modules.py", "--out", self.modules)
        note = self.run_script(MAPPER / "extract_deps.py", "--modules", self.modules, "--out", self.deps, code=3)
        self.assertIn("Unsupported dependency input", note)
        self.assertEqual(self.deps.read_bytes(), previous)

    def test_invalid_sources_do_not_replace_previous_output(self):
        source = self.add("module.py", "pass\n")
        self.create_graph()
        previous_modules, previous_deps = self.modules.read_bytes(), self.deps.read_bytes()
        source.write_text("import (", encoding="utf-8")
        self.run_script(MAPPER / "extract_modules.py", "--out", self.modules, code=1)
        self.run_script(MAPPER / "extract_deps.py", "--modules", self.modules, "--out", self.deps, code=1)
        self.assertEqual(self.modules.read_bytes(), previous_modules)
        self.assertEqual(self.deps.read_bytes(), previous_deps)
        self.modules.write_text('{"schemaVersion": 1, "modules": [{"id": "../module.py", "language": "python"}]}')
        self.run_script(MAPPER / "extract_deps.py", "--modules", self.modules, "--out", self.deps, code=1)
        self.assertEqual(self.deps.read_bytes(), previous_deps)

    def test_glossary_uses_explicit_entries_in_nondefault_specs_directory(self):
        source = self.add("custom-specs/soul.md", "# Soul\n\n## Purpose\n**Ignore** — prose\n\n## Glossário\n- **Pedido** — Order\n")
        output = self.root / "output/soul.json"
        self.run_script(SOUL, "--src", source, "--out", output)
        self.assertEqual(json.loads(output.read_bytes())["concepts"], [{"term": "Pedido", "definition": "Order"}])
        previous = output.read_bytes()
        source.unlink()
        self.run_script(SOUL, "--src", source, "--out", output, code=1)
        self.assertEqual(output.read_bytes(), previous)


if __name__ == "__main__":
    unittest.main()
