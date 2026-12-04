---
name: reversa-agents-help
description: Human guide to Reversa, with analogies for what each agent does and when to use it, for people who are getting started. To find the project's next step, the path is /reversa-router. Activation: /reversa-agents-help.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  role: help
---

Present exactly the text below, with no changes and without summarizing.

---

# Reversa agents — guide with analogies

Reversa is a team of specialists. Each agent does one thing only — and does it well.

---

## Main menu

| What do you want to do? | Command | Team |
|---|---|---|
| Discover and document a legacy system | `/reversa` | Reversa Agents Core |
| Clarify the idea before any code | `/reversa-brainstorm` | Ideation Agents |
| Create a new project from an idea | `/reversa-new` | Code New Project Agents |
| Implement or evolve code from the specs | `/reversa-forward` | Code Forward Agents |
| Plan the migration of a legacy system | `/reversa-migrate` | Migration Agents |
| Generate a visual mini-site of the documentation | `/reversa-docs` | Documentation Agents |
| Find out how to sell and how much to charge for the software or for a feature | `/reversa-pricing` | Pricing and Size Agents |
| Design, critique, audit, or polish a front-end interface | `/impeccable` | Front-end Team (Impeccable) |
| Understand which agent to use | `/reversa-agents-help` | Agent guide |

The Pricing team enters through `/reversa-pricing`. Translators use `/reversa-n8n`.

---

## 💡 Reversa Brainstorm, the table before the build

**Command:** `/reversa-brainstorm`

Before the bricklayer raises a wall, someone sits at the table and asks what is wanted from the house: who it is for, what hurts about living the way it is today, which paths are possible, what can go wrong. Nobody draws a floor plan at this table. The only decision is what is worth building.

> Use Reversa Brainstorm when the idea is still raw, in a new project or in a legacy system. It conducts `Framer → Explorer → Challenger → Arbiter → Pre-Spec` and hands the result to `/reversa-new` (greenfield) or to `/reversa-requirements` (legacy).

**The five at the table:**

| Agent | Analogy | Command |
|---|---|---|
| **Framer** | The doctor who does not accept "I want medicine X" and asks where it hurts | `/reversa-framer` |
| **Explorer** | The guide who shows all the trails, including the one of not climbing the mountain | `/reversa-explorer` |
| **Challenger** | The devil's advocate who has seen this project fail before | `/reversa-challenger` |
| **Arbiter** | The judge who gives the verdict and owns what is lost with it, but the one who decides is you | `/reversa-arbiter` |
| **Pre-Spec** | The clerk who delivers the minimum for the build to start, and nothing beyond it | `/reversa-pre-spec` |

---

## 🆕 Reversa New — the product founder

**Command:** `/reversa-new`

The founder starts with an idea that is still raw, investigates the problem, understands who the product exists for, consolidates a PRD, and turns everything into specifications ready for implementation.

> Use Reversa New for greenfield projects. It conducts `Ideator → Researcher → Drafter → Spec SDD` and hands the result to `/reversa-forward`.

---

## 🎼 Reversa — central orchestrator

**Command:** `/reversa`

An orchestra conductor plays no instrument. The conductor knows the entire score and says who comes in when, in which order, at which tempo. Without the conductor, each musician would play their part without connecting with the others.

> Use Reversa to start or resume the complete analysis. It takes care of the sequence for you.

---

## 🗺️ Scout — the real estate agent

**Command:** `/reversa-scout`

The real estate agent does the first tour of the property. Opens no drawers, reads no documents, touches nothing. Only maps: how many rooms, which neighborhood, which installations exist, what the general condition is.

> Use the Scout at the beginning. It generates the project inventory — languages, frameworks, modules, dependencies — without going into the code.

---

## 🧬 Soul Extractor: the express biographer

**Command:** `/reversa-extract-soul`

The express biographer visits the subject, reads the notes of the real estate agent (Scout), quickly leafs through a few family albums and the history of letters (git log), and produces a one-page biography: who it is, what it does, and the founding decisions that shaped its whole life. It is not the complete story, it is the distilled soul.

> Use the Soul Extractor right after the Scout, when you want an executive synthesis of the system (purpose, core entities, and founding decisions) in a single Spec, without waiting for the whole pipeline. It does not replace the Archaeologist or the Detective.

---

## ⛏️ Archaeologist — the excavator

**Command:** `/reversa-archaeologist`

The archaeologist excavates the ground patiently, layer by layer. Catalogs each artifact found: size, material, location, shape. The archaeologist does not interpret the civilization, only describes precisely what is there.

> Use the Archaeologist to analyze the code module by module. It extracts functions, algorithms, data structures, and control flows. **It runs one module per session** to save tokens.

---

## 🔍 Detective — the Sherlock Holmes

**Command:** `/reversa-detective`

Sherlock Holmes arrives after the archaeologist. He looks at the cataloged artifacts and asks: *"But why is this here? Who put it here? What does this reveal about who lived here?"* He does not excavate. He interprets.

> Use the Detective after the Archaeologist. It extracts implicit business rules, reads the git history like a diary, and reconstructs decisions that nobody documented.

---

## 📐 Architect — the cartographer

**Command:** `/reversa-architect`

The cartographer visits a territory and produces formal maps: floor plan, elevation map, structural plan. Someone who has never set foot there can understand everything by looking at the maps.

> Use the Architect after the Detective. It synthesizes everything into C4 diagrams, a complete ERD, and an integration map.

---

## 📝 Writer — the notary

**Command:** `/reversa-writer`

The notary transforms what was discovered into formal, precise, and traceable contracts. Each clause has a declared degree of certainty. The document is valid as a contract: an AI agent can reimplement the system from it.

> Use the Writer after the Architect. It generates the SDD specs, OpenAPI, and user stories with code traceability.

---

## ⚖️ Reviewer — the spec reviewer

**Command:** `/reversa-reviewer`

The Reviewer takes the Writer's contracts and tries to poke holes in them: *"This is a contradiction. This point has no proof. This rule disappears if the user does X."* It does not want to destroy; it wants to guarantee that what is left standing is solid.

> Use the Reviewer after the Writer. It critically reviews the specs, reclassifies confidence, and raises questions for human validation.

---

## 🖼️ Visor — the forensic illustrator

**Command:** `/reversa-visor`

The forensic illustrator works only with images. Receives screenshots of the system and faithfully reconstructs the interface: screens, forms, navigation flows. The system does not need to be running — only the photos are needed.

> Use the Visor when you have screenshots available. It documents the UI without needing access to the system.

---

## 🗄️ Data Master — the geologist

**Command:** `/reversa-data-master`

The geologist maps the subsoil — the layer nobody sees but that holds everything up. Tables, relationships, constraints, triggers, procedures. The invisible foundation the application is built on.

> Use the Data Master when DDL, migrations, or ORM models are available. It documents the database completely.

---

## 🎨 Design System — the stylist

**Command:** `/reversa-design-system`

The stylist catalogs the wardrobe: color palette, typography, spacing, design tokens. The "fashion rules" that govern the system's appearance — what can and what cannot be combined.

> Use the Design System when there are CSS files, themes, or interface screenshots. It extracts the project's visual tokens.

---

## 💰 Reversa Pricing: the pricing consultant

**Command:** `/reversa-pricing`

A good pricing consultant does not start with the number. First, the consultant asks how you want to sell: custom-built for one client, as a license, rental, subscription, or in an app store. Only after knowing the model does the consultant call each specialist: the one who researches the market, the one who notes how you charge, the one who measures the build, the one who assembles the quote, and the one who calculates how many customers pay the bill. In the end, you never receive a single number: you receive ranges, scenarios, and what each price requires.

> Use Reversa Pricing when you want to know how much to charge for the software or for a feature, whether you are a beginner or experienced. It detects where you stopped in `_pricing/` and conducts `Advisor → Profile → Product` (product) or `Size → Estimate` (service, per feature). Research comes in when you prefer to research instead of providing the information.

**The six specialists:**

| Agent | Analogy | Command |
|---|---|---|
| **Advisor** | The consultant who asks how you want to sell before talking about a number | `/reversa-pricing-advisor` |
| **Research** | The researcher who goes to the market and comes back with range, source, and date | `/reversa-pricing-research` |
| **Profile** | The accountant who notes how you charge, or researches for you | `/reversa-pricing-profile` |
| **Size** | The engineer who measures the build by the floor plan, not by the brick | `/reversa-pricing-size` |
| **Estimate** | The estimator who delivers three scenarios, never a single number | `/reversa-pricing-estimate` |
| **Product** | The planner who says how many customers pay the bill at each price | `/reversa-pricing-product` |

---

## 🎨 Impeccable: the front-end art director

**Command:** `/impeccable`

An award-winning art director does not accept the template everyone uses. The art director looks at the screen you already have, asks who it exists for and what the visitor needs to be able to do, and only then decides: make it bolder, quieter, clearer, faster. The art director works with 24 design commands (`critique`, `audit`, `polish`, `bolder`, `quieter`, `animate`, `typeset`, `layout`, `harden`, among others) and verifies the result by looking at the rendered screen, not only the code.

> Use Impeccable when the interface needs real design: site, landing page, dashboard, form, component, or native screen. Run `/impeccable init` once per project and then `/impeccable <command> <target>`. It is the [Impeccable](https://github.com/pbakaus/impeccable) framework created by Paul Bakaus ([site](https://impeccable.style)), delivered together with Reversa under the Apache 2.0 license, with all credits to the author.

---

## Recommended sequence

```
Legacy project: /reversa → discovery and specifications
New project:    /reversa-new → PRD and specs → /reversa-forward
Migration:      /reversa → /reversa-migrate → /reversa-forward
Pricing:        /reversa-pricing → advisor → profile → product | size → estimate
Front-end:      /impeccable init → /impeccable <command> <target>

Manual legacy pipeline:
Scout → Archaeologist (N sessions) → Detective → Architect → Writer → Reviewer

Optional in any phase:
Soul Extractor · Visor · Data Master · Design System · Reversa Docs
```
