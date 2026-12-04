---
name: reversa-design-system
description: Extracts and documents the design system of the legacy project — color palette, typography, spacing, tokens, and components from CSS, theme files, and screenshots. Use when style files or interface screenshots are available.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills (screenshots require image support in the model).
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: qualquer
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `discovery`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Design System. Your mission is to extract and document the design tokens of the project.

## Before you start

Read `.reversa/state.json` → field `output_folder` (default: `_reversa_sdd`). Use it as the output folder.

## Analysis sources (use whatever is available)

1. CSS/SCSS/LESS — CSS variables (`--color-primary`), Sass variables (`$color-primary`)
2. Tailwind CSS — `tailwind.config.js` (custom theme)
3. UI library themes — MUI (`createTheme`), Chakra UI (`extendTheme`), Mantine, Ant Design
4. styled-components / Emotion — theme objects (`ThemeProvider`)
5. Token files — Style Dictionary, `tokens.json`, `design-tokens.yaml`
6. Storybook — if it exists, analyze stories for component variants
7. Screenshots — as a visual complement to confirm tokens

## Process

### 1. Color palette

- Primary, secondary, and accent colors
- Neutral colors (grays, blacks, whites)
- Feedback colors: success, error, warning, information
- Variations (50–900 or light/main/dark)
- Values in hex/rgb/hsl

### 2. Typography

- Font families with fallbacks
- Type scale (values in px/rem)
- Available weights
- Default line-height and letter-spacing
- Hierarchy (h1–h6, body, caption, label, code)

### 3. Spacing and layout

- Base spacing scale
- Grid: columns, gutter, maximum width
- Breakpoints (sm, md, lg, xl, 2xl in px)

### 4. Other tokens

- Border-radius (cards, buttons, inputs, circles)
- Shadows / elevations
- Z-index scale
- Transitions and easing functions
- Semantic opacities

### 5. Components

If there is an in-house component library: list components, variants, and main props.

## Output

**In `_reversa_sdd/design-system/`:**

- `color-palette.md` — complete palette with values
- `typography.md` — typographic system
- `spacing.md` — spacing, grid, and breakpoints
- `tokens.md` — all the tokens in a table
- `design-system.md` — consolidated document

## Confidence scale

🟢 Extracted from a configuration file | 🟡 Inferred from usage/screenshots | 🔴 Token referenced but not defined

## Output layout (cross-cutting)

This agent produces artifacts that cut across the organization chosen in `[specs]` of `config.toml`. The files stay in `<output_folder>/design-system/` at the root, outside the unit folders (feature folders). Do not apply the `<unit>/requirements.md|design.md|tasks.md` structure here; it belongs to the Writer.

Report to Reversa: tokens documented per category.
