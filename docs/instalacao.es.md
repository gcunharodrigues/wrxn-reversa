# Instalación

## Requisitos

- **Node.js 18+** instalado en tu máquina

Si no tienes Node.js, instálalo en [nodejs.org](https://nodejs.org) y vuelve aquí.

---

## Un comando, eso es todo

En la raíz del proyecto heredado que quieres analizar:

```bash
npx wrxn-reversa install
```

El instalador hace todo esto por ti:

1. Detecta los motores de IA presentes en el entorno (Claude Code, Codex, Cursor, Gemini CLI, Windsurf)
2. Confirma qué motores configurar; instala el paquete completo, sin selección de equipos
3. Recopila el nombre del proyecto, idioma y preferencias
4. Instala las skills en `.agents/skills/` y crea enlaces por skill o copias para Claude Code y Kiro si se seleccionan
5. Escribe la tarjeta de enrutamiento en un bloque marcado en `AGENTS.md`, en `CLAUDE.md` para Claude Code y en los archivos de reglas de cada motor.
6. Crea la estructura `.reversa/` con estado, configuración y plan
7. Genera el manifiesto SHA-256 para actualizaciones seguras en el futuro

Es como `npm install`, pero para tu equipo de agentes de ingeniería inversa.

---

## Qué se crea en el proyecto

```
proyecto-heredado/
├── .reversa/               ← estado, config y contexto del análisis
├── .agents/skills/         ← agentes universales (todos los motores)
├── .claude/skills/         ← mirror para Claude Code
├── .claude/rules/reversa.md ← tarjeta de enrutamiento de Claude Code (si se elige)
├── .agents/rules/reversa.md ← tarjeta de enrutamiento de OMP y otros harnesses
├── AGENTS.md               ← bloque marcado de enrutamiento de Reversa
├── CLAUDE.md               ← bloque marcado de enrutamiento de Reversa (si se elige Claude Code)
└── _reversa_sdd/           ← donde se generarán las specs (vacío inicialmente)
```

!!! success "Tus archivos quedan intactos"
    El instalador crea archivos nuevos. En un archivo de instrucciones existente solo agrega un bloque marcado de Reversa, y solo si eliges "Merge". Nunca elimina tus archivos.

---

## Backup antes de empezar

!!! warning "Recomendación fuerte: haz un backup"
    Aunque Reversa nunca modifica tus archivos, los agentes de IA pueden cometer errores. Antes de iniciar el análisis:

    1. Asegúrate de que todos los archivos están commiteados en Git
    2. Ten el repositorio en GitHub, GitLab o Bitbucket
    3. Haz una copia local de la carpeta como seguridad extra: `cp -r mi-proyecto mi-proyecto-backup`

    Si algo inesperado ocurre, `git restore .` lo resuelve.

---

## Agregar otro motor después

Si quieres añadir soporte para otro motor más tarde:

```bash
npx wrxn-reversa add-engine
```

El instalador detecta lo que ya existe y agrega solo lo que falta.
