# Adapter Pairs

Map of the source→target pairs supported in v1, with the mode recommended by default and the canonical spec format to use in `target_screens.md`. Pairs not listed return `EC-01` and offer the raw template.

## Master table

| Source | Target | Recommended mode | Adapter | Spec format |
|---|---|---|---|---|
| `cobol-ansi-tui` | `go-cli` | literal | `cobol_ansi__go_cli` | `ansi-byte-stream` |
| `cobol-ansi-tui` | `rust-cli` | literal | `cobol_ansi__rust_cli` | `ansi-byte-stream` |
| `cobol-ansi-tui` | `web-spa` | modernized | `cobol_ansi__web_spa` | `component-tree` |
| `cobol-screen-section` | `go-cli` | literal | `cobol_screen__go_cli` | `ansi-byte-stream` |
| `ncurses-c` | `go-cli` | literal | `ncurses__go_cli` | `ansi-byte-stream` |
| `ncurses-c` | `rust-cli` | literal | `ncurses__rust_cli` | `ansi-byte-stream` |
| `delphi-vcl` | `web-spa` | modernized | `delphi_vcl__web_spa` | `component-tree` |
| `delphi-vcl` | `tauri` | modernized (with a literal-ish option) | `delphi_vcl__tauri` | `component-tree` |
| `delphi-vcl` | `electron` | modernized | `delphi_vcl__electron` | `component-tree` |
| `delphi-firemonkey` | `flutter` | modernized | `delphi_firemonkey__flutter` | `composable` |
| `vb6` | `web-spa` | modernized | `vb6__web_spa` | `component-tree` |
| `vb6` | `tauri` | modernized | `vb6__tauri` | `component-tree` |
| `vbnet-winforms` | `web-spa` | modernized | `vbnet_winforms__web_spa` | `component-tree` |
| `csharp-winforms` | `web-spa` | modernized | `csharp_winforms__web_spa` | `component-tree` |
| `csharp-wpf` | `web-spa` | modernized | `csharp_wpf__web_spa` | `component-tree` |
| `win32-mfc` | `web-spa` | modernized | `win32_mfc__web_spa` | `component-tree` |
| `win32-raw` | `web-spa` | modernized | `win32_raw__web_spa` | `component-tree` |
| `asp-classic` | `web-spa` (React/Vue/Svelte) | modernized | `asp_classic__spa` | `route-component` |
| `aspnet-webforms` | `web-spa` | modernized | `aspnet_webforms__spa` | `route-component` |
| `jsp` | `web-spa` | modernized | `jsp__spa` | `route-component` |
| `php-server-rendered` | `web-spa` | modernized | `php__spa` | `route-component` |
| `html-legacy-jquery` | `web-spa` | modernized | `html_legacy__spa` | `route-component` |
| `android-xml-java` | `flutter` | modernized | `android_xml__flutter` | `composable` |
| `android-xml-java` | `compose` | modernized (close idiom) | `android_xml__compose` | `composable` |
| `android-xml-kotlin` | `compose` | modernized (close idiom) | `android_xml_kt__compose` | `composable` |
| `ios-xib-objc` | `flutter` | modernized | `ios_xib_objc__flutter` | `composable` |
| `ios-xib-objc` | `swiftui` | modernized (close idiom) | `ios_xib_objc__swiftui` | `composable` |
| `ios-xib-swift` | `swiftui` | modernized (close idiom) | `ios_xib_swift__swiftui` | `composable` |

## Modes available per pair

For each pair, three modes are generally presented to the user, but for some combinations literal mode is **not viable**. The table below restricts them.

| Pair | Literal viable? | Why |
|---|---|---|
| `cobol-ansi-tui` → `go-cli` | yes | text terminals honor ANSI byte for byte |
| `cobol-ansi-tui` → `web-spa` | no | a terminal has no literal equivalent in the DOM; refuses literal mode |
| `delphi-vcl` → `web-spa` | partial | only with a screenshot of the legacy system and explicit acceptance; pixel-perfect is rare |
| `win32-mfc` → `web-spa` | no | refuses literal mode; recommends modernized |
| `android-xml-*` → `flutter` | partial | only with screenshots per density; pixel-perfect depends on the font |
| `android-xml-*` → `compose` | partial | same idiom, closer, but widgets diverge |
| `ios-xib-*` → `swiftui` | partial | same platform, but constraints and auto-layout diverge |

When `literal` is not viable, the agent presents only modernized and hybrid as options, and explains to the user why literal was discarded.

## Spec format per kind

### `ansi-byte-stream` (text terminals)

Each line is a `bytes` block containing the literal sequence, including ANSI escapes. Use `\x1b[...m` for colors. Interpolations are declared with `interpolations.<name>` per line. User inputs go through `spec.input_prompts`.

Typical target implementation: one function per screen in `pkg/menu/screens.<ext>` that writes to `io.Writer`.

### `component-tree` (graphical desktop/web/mobile, modernized mode)

Use named components and tokens.
Use `submit_event` only for explicit submission, and `persist_on` on the fields when the observed trigger is per field.
Record `spec.interaction` for forms of any adapter: `save_model`, `save_scope`, `validation_timing`, `feedback`, `dirty_guard`, and `keyboard`.
Declare states and messages at the observed granularity, such as `saving`, `saved`, and `error` per field.
Use `unknown` for what was not determined; do not choose a model by default.

Use the approved target framework and component library in the stack record or standalone screen decision.
Report an unresolved choice before generating a framework-specific spec.

### `route-component` (modernized web from server-rendered)

Includes `spec.route` (canonical URL of the target) and `spec.layout` (parent layout). The body is a `component-tree`. `spec.api_changes` lists the HTTP contract changes between the legacy system and the target (URL, method, content-type), referencing deviations.

### `composable` (cross-platform mobile)

A `spec.composable` block with declarative pseudocode in the idiom of the target (Flutter Dart, Compose Kotlin, SwiftUI Swift). Includes `spec.viewmodel` when the target separates view and state.

### `raw-prose` (EC-01 fallback)

When the adapter does not cover the pair. The content is structured prose with mandatory sections (identity, layout, fields, messages, events, validations). Each screen in `raw-prose` must have a recorded deviation pointing out that the coder will need to interpret the prose.

## Special entries and states

Every spec, in any kind, can include:

- `spec.normalize`: rules accepted in the comparison with the golden file (line endings, trailing spaces, trim ANSI, etc.).
- `spec.interpolations`: points where dynamic domain data enters (e.g., `{{titular}}`, `{{saldo}}`). With types and constraints (max_width, regex, lookup).
- `spec.transitions`: list of events that lead to another screen.
- `spec.legacy_origin`: `file:line` or `file:paragraph` path in the legacy system.
- `spec.deviations`: `DEV-XXX` ids that affect the screen.

## Pairs not covered in v1

- Platforms with custom rendering (HTML5 Canvas, OpenGL, games): return `EC-01`.
- 3D, AR/VR: out of scope (NG-07).
- Voice / conversational: out of scope.
- Discontinued embedded plugins (Crystal Reports, Flash, ActiveX): handled in v2 (OQ-03).

New pairs can be added as rows in this table, together with a descriptive adapter (not code; it is a textual heuristic the agent uses to generate the spec).
