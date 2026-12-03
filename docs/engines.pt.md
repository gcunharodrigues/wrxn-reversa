# Engines suportadas

O Reversa funciona com as principais engines de IA do mercado. O instalador detecta automaticamente quais estão presentes no ambiente, mas você pode adicionar mais a qualquer momento com `npx wrxn-reversa add-engine`.

---

## Compatibilidade

| Engine | Arquivo criado | Skills path | Como ativar |
|--------|---------------|-------------|-------------|
| **Claude Code** ⭐ | `.claude/rules/reversa.md` | `.claude/skills/reversa-*/` e `.agents/skills/reversa-*/` | `/reversa` |
| **Codex** ⭐ | `AGENTS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Cursor** ⭐ | `.cursor/rules/reversa.mdc` | `.agents/skills/reversa-*/` | `/reversa` |
| **Gemini CLI** | `GEMINI.md` | `.agents/skills/reversa-*/` | `/reversa` |
| **Windsurf** | `.windsurfrules` | `.agents/skills/reversa-*/` | `/reversa` |
| **Antigravity** | `AGENTS.md` | `.agents/skills/reversa-*/` | `/reversa` |
| **Kiro** | `.kiro/steering/reversa.md` | `.kiro/skills/reversa-*/` e `.agents/skills/reversa-*/` | `/reversa` |
| **Opencode** | `AGENTS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Hermes** | `AGENTS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Cline** | `.clinerules` | `.agents/skills/reversa-*/` | `/reversa` |
| **Roo Code** | `.roorules` | `.agents/skills/reversa-*/` | `/reversa` |
| **GitHub Copilot** | `.github/copilot-instructions.md` | `.agents/skills/reversa-*/` | `/reversa` |
| **Aider** | `CONVENTIONS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Amazon Q Developer** | `.amazonq/rules/reversa.md` | `.agents/skills/reversa-*/` | `/reversa` |

---

## Claude Code

A engine mais testada e com melhor suporte. Usa slash commands nativos, o que torna a ativação intuitiva. O Reversa cria os arquivos em `.claude/skills/` e em `.agents/skills/` (para compatibilidade com outras engines que possam ser adicionadas depois).
O cartão de roteamento fica em `.claude/rules/reversa.md`, então o Claude Code continua lendo o seu `AGENTS.md`.
O `update` remove o texto do Reversa de um `CLAUDE.md` gravado por versões antigas e mantém o seu texto.

---

## Codex

Totalmente compatível. Como o Codex não usa slash commands, a ativação é pelo nome do agente diretamente: `reversa`, `reversa-scout`, etc. O arquivo `AGENTS.md` na raiz do projeto serve como ponto de entrada.

---

## Cursor

Compatível via `.cursor/rules/reversa.mdc` (`alwaysApply: true`). O `update` tira o texto do Reversa de um `.cursorrules` antigo.

---

## Gemini CLI e Windsurf

Suporte completo. Os agentes ficam em `.agents/skills/` e são acessados via os mecanismos nativos de cada engine.

---

## Antigravity

Plataforma de desenvolvimento agêntico do Google, lançada em novembro de 2025. Lê `AGENTS.md` nativamente (mesmo arquivo do Codex). Se Codex já estiver instalado no projeto, o `AGENTS.md` existente é reaproveitado sem duplicação. Comando CLI: `agy`.

---

## Kiro

IDE agêntico da Amazon. O Kiro descobre skills nativamente em `.kiro/skills/`. O instalador coloca os agentes em `.kiro/skills/` (e também em `.agents/skills/` para compatibilidade com outras engines) e grava o cartão de roteamento em `.kiro/steering/reversa.md`. A ativação é via `/reversa` ou auto-discovery pela descrição do skill.

---

## Opencode

Agente de codificação open source para terminal (SST). Lê `AGENTS.md` nativamente, mesma convenção do Codex. Comando CLI: `opencode`. Como Codex, a ativação é pelo nome do agente: `reversa`.

---

## Hermes

Agente pessoal para terminal (Python). Lê `AGENTS.md` nativamente, mesmo arquivo do Codex. Comando CLI: `hermes`. A ativação é pelo nome do agente: `reversa`.

O Hermes só descobre skills na casa dele (`~/.hermes/skills/`), nunca no projeto, então ele chega nos agentes do Reversa pelo caminho citado no `AGENTS.md` (`.agents/skills/reversa/SKILL.md`), e não por descoberta automática. Para tê-los como slash commands nativos (`/reversa`), acrescente o `.agents/skills` do projeto em `skills.external_dirs` no `config.yaml` do Hermes, usando caminho **absoluto** (entradas relativas resolvem contra o `HERMES_HOME`, não contra o projeto). O instalador não mexe nesse arquivo.

---

## Cline e Roo Code

Extensions de VS Code com suporte a regras personalizadas via `.clinerules` e `.roorules` respectivamente. O padrão é idêntico ao Cursor e Windsurf: arquivo de regras na raiz do projeto que instrui o agente ao ativar `/reversa`.

---

## GitHub Copilot

Usa `.github/copilot-instructions.md` como arquivo de instruções customizadas, lido automaticamente pelo Copilot em toda sessão. O instalador cria o arquivo dentro de `.github/` (que pode já existir no projeto).

---

## Aider

Agente de codificação para terminal. O entry file `CONVENTIONS.md` na raiz é passado via `--read CONVENTIONS.md` ou configurado em `.aider.conf.yml`. Como Codex e Opencode, a ativação é pelo nome: `reversa`.

---

## Amazon Q Developer

CLI de IA da AWS. Usa regras em `.amazonq/rules/` para instruir o agente por projeto. O instalador cria `.amazonq/rules/reversa.md` sem interferir em outras regras que você já tenha nessa pasta.

---

## Múltiplas engines no mesmo projeto

Você pode ter todas as engines instaladas ao mesmo tempo. Os agentes em `.agents/skills/` são compartilhados por todas.
Toda instalação também grava `.agents/rules/reversa.md` (`alwaysApply: true`), lido pelo OMP e por outros harnesses que usam `.agents/rules/`.
Num arquivo compartilhado (`AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `CONVENTIONS.md`, `.windsurfrules`, `.clinerules`, `.roorules`), o Reversa grava um bloco entre `<!-- reversa:begin … -->` e `<!-- reversa:end -->`.
O `update` troca só esse bloco, e só se você não o editou. O `uninstall` remove só esse bloco. O seu texto fora dele nunca muda.
Se você responder "Skip" para um arquivo, o Reversa registra a escolha e não pergunta de novo.

Se você trabalha em equipe e cada pessoa usa uma engine diferente, isso funciona normalmente: cada um usa o arquivo de entrada da sua engine, mas todos os agentes estão no mesmo lugar.
