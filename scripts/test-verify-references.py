#!/usr/bin/env python3
"""Exercise the reference gate against temporary, independent repositories."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("verify-references.py").resolve()


class ReferencesTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.put("agents/reversa-example/SKILL.md", "# Example\n")

    def put(self, name, body):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body, encoding="utf-8")

    def run_gate(self):
        return subprocess.run([sys.executable, str(SCRIPT), str(self.root)],
                              capture_output=True, text=True, check=False, timeout=5)

    def diagnose(self, path, value, expected):
        result = self.run_gate()
        self.assertEqual(result.returncode, 1, result.stderr or result.stdout)
        self.assertIn(f"{path}: {value}: expected {expected}", result.stdout)

    def test_unknown_command_in_fenced_example(self):
        self.put("templates/example.md", "```text\n/reversa-missing\n```\n")
        self.diagnose("templates/example.md:2", "/reversa-missing", "a bundled skill ID")

    def test_checks_installed_roots_and_rejects_source_path(self):
        path = "agents/reversa-example/SKILL.md"
        self.put(path, "# Example\nRead `reversa-helper/references/contract.md`.\n")
        self.put("agents/reversa-helper/SKILL.md", "# Helper\n")
        self.diagnose(f"{path}:2", "reversa-helper/references/contract.md", "a shipped sibling skill path")
        self.put("agents/reversa-helper/references/contract.md", "# Contract\n")
        self.assertEqual(self.run_gate().returncode, 0)
        self.put(path, "Read `.kiro/skills/reversa-helper/references/contract.md`.\n"
                       "Read `agents/reversa-helper/references/contract.md`.\n")
        self.diagnose(f"{path}:2", "agents/reversa-helper/references/contract.md", "an installed path")

    def test_generated_path_requires_a_declaration(self):
        self.put("agents/reversa-architect/SKILL.md", "Writes `stack.md`.\n")
        self.put("templates/example.md", "Read `<output_folder>/stack.md`.\n")
        self.assertEqual(self.run_gate().returncode, 0)
        self.put("templates/example.md", "Read `<output_folder>/stcak.md`.\n")
        self.diagnose("templates/example.md:1", "<output_folder>/stcak.md", "a declared output artifact")
        self.put("templates/example.md", "Read `<output_folder>/stack.md`.\n")
        self.put("agents/reversa-architect/SKILL.md", "No longer produces the artifact.\n")
        self.diagnose("templates/example.md:1", "<output_folder>/stack.md", "a declared output artifact")

    def test_legacy_phase_activation_and_missing_role_section(self):
        path = "agents/reversa-forward/SKILL.md"
        self.put(path, "## Modo de execução\nAtive o skill.\nLeia o `SKILL.md` da pasta irmã.\n")
        self.diagnose(f"{path}:1", "reversa-forward", "a CONTINUAR section")
        self.diagnose(f"{path}:2", "Ative o skill", "read the sibling SKILL.md")
        self.put(path, "## Modo de execução\nNunca ative o skill.\nLeia o `SKILL.md` da pasta irmã.\n## Ao receber CONTINUAR\n")
        self.assertEqual(self.run_gate().returncode, 0)

    def test_vendor_and_external_exclusions(self):
        self.put("agents/impeccable/reference/example.md", "Read `/reversa-missing`.\n")
        self.put("templates/example.md", "[external](https://example.org/reversa-missing)\n"
                 "[parameterized](../<module>/readme.md)\n")
        result = self.run_gate()
        self.assertEqual(result.returncode, 0, result.stderr or result.stdout)

    def test_catalog_parity(self):
        canonical = "templates/migration/catalogs/paradigm_catalog.md"
        installed = "agents/reversa-paradigm-advisor/references/paradigm-catalog.md"
        self.put(canonical, "# Current catalog\n")
        self.put(installed, "# Old catalog\n")
        result = self.run_gate()
        self.assertEqual(result.returncode, 1)
        self.assertIn(f"{installed}: expected an exact copy of {canonical}", result.stdout)
        self.put(installed, "# Current catalog\n")
        self.assertEqual(self.run_gate().returncode, 0)

    def test_claude_definition_link_resolves_in_installed_layout(self):
        path = "templates/impeccable-agents/claude-code/impeccable-reviewer.md"
        self.put(path, "[Review](../skills/impeccable/reference/review.md)\n")
        self.diagnose(f"{path}:1", "../skills/impeccable/reference/review.md", "a shipped Impeccable skill reference")
        self.put("agents/impeccable/reference/review.md", "# Review\n")
        self.assertEqual(self.run_gate().returncode, 0)


if __name__ == "__main__":
    unittest.main()
