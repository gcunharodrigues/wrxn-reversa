#!/usr/bin/env python3
"""Validate first-party Markdown references against source and installed layouts."""

import argparse
import posixpath
import re
from functools import cache
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit

SKILL = r"(?:reversa(?:-[a-z0-9]+)*|impeccable)"
COMMAND = re.compile(rf"(?<![\w./-])/(?P<id>{SKILL})(?![\w-])")
CODE = re.compile(r"(?<!`)`(?!`)([^`]+)`(?!`)")
LINK = re.compile(r"\[[^\]]+\]\((<[^>]+>|[^\s)]+)(?:\s+\"[^\"]*\")?\)")
INSTALLED = (".agents/skills/", ".claude/skills/", ".kiro/skills/")
GENERATED = {"<output_folder>/": "output", "_reversa_sdd/": "output",
             "<forward_folder>/": "forward", "_reversa_forward/": "forward"}
ENGINEERING_READERS = ("reversa-coding", "reversa-worker", "reversa-plan", "reversa-code-express", "reversa-add", "reversa-reconstructor",
                       "reversa-new", "reversa-designer", "reversa-forward-autonomous")
ORCHESTRATORS = {"reversa", "reversa-new", "reversa-migrate", "reversa-forward", "reversa-forward-autonomous"}
GUIDED = {"reversa-new", "reversa-forward"}
EXECUTION = re.compile(r"^## (?:Modo de execução|Controle da execução|Execution mode|Execution control|Execution)\s*$", re.M | re.I)
SIBLING = re.compile(r"(?:pasta irmã|pastas irmãs|sibling (?:skill|directory|folder))", re.I)
ACTIVATE = re.compile(r"(?P<negative>\b(?:não|nunca|never|do not)\s+)?\b(?:ative o skill|activate the skill)\b", re.I)

# Key: (output tree, producer). Each literal below must still appear in its producer.
ARTIFACTS = {
    ("output", "scout"): "inventory.md dependencies.md",
    ("output", "archaeologist"): "code-analysis.md data-dictionary.md",
    ("output", "architect"): "architecture.md c4-context.md c4-containers.md c4-components.md erd-complete.md deployment.md stack.md interaction-conventions.md traceability/spec-impact-matrix.md",
    ("output", "detective"): "domain.md state-machines.md permissions.md",
    ("output", "reviewer"): "confidence-report.md gaps.md questions.md cross-review-result.md",
    ("output", "new"): "newproject-brief.md prd.md personas.md ideation.md",
    ("output", "reconstructor"): "reconstruction-plan.md",
    ("output", "extract-soul"): "soul.md",
    ("output", "design-system"): "design-system/tokens.md",
    ("output", "pricing-advisor"): "_pricing/advisor.md _pricing/advisor.json",
    ("output", "pricing-profile"): "_pricing/profile.md _pricing/profile.json",
    ("output", "pricing-product"): "_pricing/product/product.md _pricing/product/product.json",
    ("output", "migrate"): "migration/.state.json migration/migration_brief.md migration/handoff.md migration/ambiguity_log.md migration/pending_decisions.md",
    ("output", "strategist"): "migration/migration_strategy.md migration/cutover_plan.md migration/risk_register.md",
    ("output", "designer"): "migration/topology_decision.md migration/target_architecture.md migration/target_domain_model.md migration/target_data_model.md migration/data_migration_plan.md",
    ("output", "curator"): "migration/target_business_rules.md migration/discard_log.md",
    ("output", "paradigm-advisor"): "migration/paradigm_decision.md",
    ("output", "inspector"): "migration/parity_specs.md",
    ("output", "screen-translator"): "design-system/tokens-derived.md screens/inventory.json screens/golden/manifest.yaml migration/target_screens.md migration/screen_modernization_decision.md migration/screen_deviation_log.md",
    ("output", "visor"): "ui/inventory.md ui/flow.md",
    ("output", "debugger-graph"): "traceability/bugs.md",
    ("output", "writer"): "traceability/code-spec-matrix.md",
}
# A generated name is variable only where the producing workflow names that segment.
SEGMENT = r"(?:[\w.*-]|<[^/<>]+>|\[[^/\[\]]+\])+"
PATTERNS = (
    ("output", "writer", "requirements.md", rf"{SEGMENT}(?:/{SEGMENT})?/requirements\.md"),
    ("output", "writer", "design.md", rf"{SEGMENT}(?:/{SEGMENT})?/design\.md"),
    ("output", "writer", "tasks.md", rf"{SEGMENT}(?:/{SEGMENT})?/tasks\.md"),
    ("output", "writer", "user-stories/", rf"user-stories/(?:{SEGMENT}\.md|\[lista de arquivos\]|\[list of files\])"),
    ("output", "design-system", "tokens.md", r"design-system/\*\.md"),
    ("output", "archaeologist", "legacy-mapping.md", rf"{SEGMENT}/legacy-mapping\.md"),
    ("output", "visor", "screens.md", rf"{SEGMENT}/screens\.md"),
    ("output", "visor", "screenshots/", rf"{SEGMENT}/screenshots/{SEGMENT}"),
    ("output", "spec-sdd", "sdd/", rf"sdd/{SEGMENT}\.md"),
    ("output", "writer", "openapi/", rf"openapi/{SEGMENT}"),
    ("output", "archaeologist", "flowcharts/", rf"flowcharts/{SEGMENT}\.md"),
    ("output", "detective", "adrs/", rf"adrs/{SEGMENT}\.md"),
    ("output", "sync", "addenda/", rf"addenda/{SEGMENT}\.md"),
    ("output", "debugger-fix", "addenda/", rf"addenda/bug-{SEGMENT}\.md"),
    ("output", "extract-soul", "soul.", rf"soul\.{SEGMENT}\.md"),
    ("output", "inspector", "parity_tests/", rf"migration/parity_tests/(?:{SEGMENT}\.feature|\[lista de arquivos .feature\]|\[list of .feature files\])"),
    ("output", "migrate", ".logs/", rf"migration/\.logs/{SEGMENT}-migrate\.log"),
    ("output", "screen-translator", "golden/", rf"screens/golden/{SEGMENT}"),
    ("output", "pricing-estimate", "estimate.", rf"_pricing/{SEGMENT}/estimate\.(?:md|json|\{{md,json\}})"),
    ("output", "pricing-size", "size.json", rf"_pricing/{SEGMENT}/size\.json"),
    ("output", "pricing-research", "research/", rf"_pricing/research/(?:<kind>|hourly_rate|comparables|store_commission)\.(?:json|md)"),
    ("forward", "coding", "regression-watch.md", rf"{SEGMENT}/regression-watch\.md"),
    ("forward", "forward-autonomous", "questions.md", rf"{SEGMENT}/questions\.md"),
)

# Documentation support assets are shipped in the npm package, not installed at the checkout root.
DOCS_ASSET_READERS = {f"agents/reversa-{name}/SKILL.md" for name in (
    "docs", "docs-publisher", "docs-mapper", "docs-analyst", "docs-storyteller")}
# These exact values are HTML classes or metadata keys, rather than skill IDs.
NON_SKILL_VALUES = {
    "agents/reversa-arquitetura-3d/references/ERRORS.md": {
        "reversa-error-panel", "reversa-toast", "reversa-warning-banner"},
    "agents/reversa-docs-publisher/SKILL.md": {
        "reversa-category", "reversa-producer-agent", "reversa-generated-at"},
}


def placeholders(value):
    return bool(re.search(r"<[^>]+>|\[[^\]]+\]|[*{}]", value))


def relative(path):
    return not path.startswith("/") and ".." not in PurePosixPath(path).parts


def check(root: Path) -> list[str]:
    root = root.resolve()
    errors = []
    agents = root / "agents"
    skills = {p.parent.name for p in agents.glob("*/SKILL.md")}
    catalog = Path("agents/reversa-paradigm-advisor/references/paradigm-catalog.md")
    canonical = Path("templates/migration/catalogs/paradigm_catalog.md")
    if (root / canonical).exists() or (root / catalog).exists():
        if not (root / canonical).is_file() or not (root / catalog).is_file() or (
                (root / canonical).read_bytes() != (root / catalog).read_bytes()):
            errors.append(f"{catalog}: expected an exact copy of {canonical}")
    # Skills that plan or write code must send the agent to the shared engineering defaults.
    defaults = "reversa/references/engineering-defaults.md"
    for name in ENGINEERING_READERS:
        skill = agents / name / "SKILL.md"
        if skill.is_file() and defaults not in skill.read_text(encoding="utf-8"):
            errors.append(f"agents/{name}/SKILL.md: expected a reference to {defaults}")
    # The owner interview is reached from the defaults and run by the principles skill.
    for path in ("reversa/references/engineering-defaults.md", "reversa-principles/SKILL.md"):
        if (agents / path).is_file() and "owner-decisions.md" not in (agents / path).read_text(encoding="utf-8"):
            errors.append(f"agents/{path}: expected a reference to owner-decisions.md")

    @cache
    def source(path):
        path = root / path
        return path.read_text(encoding="utf-8") if path.is_file() else ""

    def declares(producer, literal):
        return literal in source(f"agents/reversa-{producer}/SKILL.md")

    def generated(kind, name):
        if not relative(name):
            return False
        if not name or name.endswith("/") or (kind == "forward" and "/" not in name and not name.endswith(".md")):
            return True  # Artifact directory, not a file.
        if kind == "output" and name in {"<arquivo>", "<file>", "<unit>/{requirements,design}.md", "<unit>/{requirements|design|tasks}.md"}:
            return all(declares("writer", f"{stem}.md") for stem in ("requirements", "design", "tasks"))
        if kind == "forward" and name.endswith("actions.md") and re.fullmatch(rf"{SEGMENT}/actions\.md", name):
            return declares("to-do", "actions.md")
        for (tree, producer), values in ARTIFACTS.items():
            if tree == kind and name in values.split() and declares(producer, name.rsplit("/", 1)[-1]):
                return True
        return any(tree == kind and re.fullmatch(pattern, name) and declares(producer, literal)
                   for tree, producer, literal, pattern in PATTERNS)

    def exists_under(path, boundary):
        physical = (root / path).resolve()
        return physical.is_relative_to((root / boundary).resolve()) and physical.exists()

    def problem(path, name, *, link=False):
        name = unquote(name.split("#", 1)[0])
        if not name or urlsplit(name).scheme or name.startswith("//"):
            return None
        for prefix, tree in GENERATED.items():
            if name.startswith(prefix):
                return None if generated(tree, name[len(prefix):]) else f"a declared {tree} artifact"
        for prefix in INSTALLED:
            if name.startswith(prefix):
                child = name[len(prefix):]
                if not child:
                    return None
                if not relative(child):
                    return "a path within the installed skills tree"
                if placeholders(child):
                    return None
                skill, _, leaf = child.partition("/")
                if skill not in skills:
                    return "a bundled skill ID"
                return None if exists_under(f"agents/{skill}/{leaf}", f"agents/{skill}") else "a shipped skill path"
        match = re.fullmatch(rf"({SKILL})/(.*)", name)
        if match:
            skill, child = match.groups()
            if skill not in skills:
                return "a bundled skill ID"
            return None if relative(child) and exists_under(f"agents/{skill}/{child}", f"agents/{skill}") else "a shipped sibling skill path"
        if name.startswith("references/") and not link:
            parts = PurePosixPath(path).parts
            if parts[0] == "agents":
                base = "/".join(parts[:2])
                return None if relative(name) and exists_under(f"{base}/{name}", base) else "a shipped skill reference"
        if name.startswith(".reversa/templates/"):
            child = name.removeprefix(".reversa/templates/")
            return None if relative(child) and (placeholders(child) or exists_under(f"templates/forward/body/{child}", "templates/forward/body")) else "a template installed from templates/forward/body"
        if name.startswith(("agents/", "templates/")):
            if placeholders(name) or (path in DOCS_ASSET_READERS and name.startswith("templates/documentation/")
                                      and relative(name) and exists_under(name, "templates/documentation")):
                return None
            return "an installed path, not a repository-only path"
        if link and not placeholders(name):
            prefix = "../skills/impeccable/"
            if path.startswith("templates/impeccable-agents/claude-code/") and name.startswith(prefix):
                # These definitions are installed in .claude/agents/.
                local = name.removeprefix(prefix)
                return None if relative(local) and exists_under(f"agents/impeccable/{local}", "agents/impeccable") else "a shipped Impeccable skill reference"
            if path == "agents/reversa-drafter/SKILL.md" and name == "./personas.md":
                # This link is emitted into the generated PRD next to personas.md.
                return None if generated("output", "personas.md") else "the declared generated personas.md"
            if name == "../stack.md" and ("/templates/" in path or path.startswith("templates/migration/artifacts/")):
                return None if generated("output", "stack.md") else "the declared generated stack.md"
            if name == "stack.md" and path.startswith("agents/reversa-reconstructor/references/"):
                return None if generated("output", "stack.md") else "the declared generated stack.md"
            target = posixpath.normpath(posixpath.join(posixpath.dirname(path), name))
            if not exists_under(target, path.split("/", 1)[0]):
                return "an existing local Markdown link destination"
        return None

    for directory in ("agents", "templates"):
        for file in sorted((root / directory).rglob("*.md")):
            path = file.relative_to(root).as_posix()
            if path.startswith("agents/impeccable/"):
                continue
            body = source(path)
            role = file.parent.name if file.name == "SKILL.md" else ""
            if role in ORCHESTRATORS:
                for rule, present in (("an execution heading", EXECUTION.search(body)),
                                      ("a sibling SKILL.md handoff", SIBLING.search(body) and "SKILL.md" in body),
                                      ("a CONTINUAR section", role not in GUIDED or re.search(r"^## .*\b(?:CONTINUAR|CONTINUE)\b", body, re.M))):
                    if not present:
                        errors.append(f"{path}:1: {role}: expected {rule}")
            for line_no, line in enumerate(body.splitlines(), 1):
                values = set()
                if role in ORCHESTRATORS:
                    for match in ACTIVATE.finditer(line):
                        if not match["negative"]:
                            values.add((match[0], "read the sibling SKILL.md instead of activating a phase"))
                for match in LINK.finditer(line):
                    ref = match[1].strip("<>")
                    if rule := problem(path, ref, link=True):
                        values.add((ref, rule))
                # Exclude URLs even in inline examples before looking for slash commands.
                clean = re.sub(r"(?:https?|ssh)://[^\s`<>]+", "", line)
                for match in COMMAND.finditer(clean):
                    if match["id"] not in skills:
                        values.add((match[0], "a bundled skill ID"))
                for match in CODE.finditer(clean):
                    ref = match[1].strip()
                    literal = ref.removeprefix("/")
                    if literal in NON_SKILL_VALUES.get(path, ()):
                        continue
                    if re.fullmatch(SKILL, literal) and literal not in skills:
                        values.add((ref, "a bundled skill ID"))
                    elif rule := problem(path, ref):
                        values.add((ref, rule))
                errors.extend(f"{path}:{line_no}: {ref}: expected {rule}" for ref, rule in sorted(values))
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, nargs="?", default=Path.cwd())
    args = parser.parse_args()
    if not (args.root / "agents").is_dir():
        parser.error("the repository root must contain agents/")
    errors = check(args.root)
    if errors:
        print("\n".join(errors))
    else:
        print("First-party skill and artifact references verified.")
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
