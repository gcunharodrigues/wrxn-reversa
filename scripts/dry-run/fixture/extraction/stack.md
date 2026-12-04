# Project stack

## Current stack

| Layer | Scope | Value | Status | Source | Rationale | Alternatives | Date |
|---|---|---|---|---|---|---|---|
| Language/runtime | Project | Node.js, ES modules | detected | package.json | — | — | — |
| Backend | Project | node:http, no framework | detected | src/server.js | — | — | — |
| Database | Project | in-memory object | detected | src/db.js | — | — | — |
| Testing | Project | — | unknown | — | — | — | — |
| Build/deploy | Project | — | unknown | — | — | — | — |
| Code structure | Project | one file per component | detected | src/ | — | — | — |
| Configuration/secrets | Project | constants in code | detected | src/server.js | — | — | — |
| Logging/observability | Project | console.log | detected | src/orders.js | — | — | — |

## Migration target

| Layer | Scope | Value | Status | Source | Rationale | Alternatives | Date |
|---|---|---|---|---|---|---|---|
