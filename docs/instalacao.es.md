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

---

## Repositorios de código coordinados desde un hub

Un equipo puede mantener las specs, los planes y el estado de los flujos Reversa en un repositorio, el hub, y el código en otros repositorios.
Cada repositorio de código recibe una instalación satélite: las skills y las reglas de los agentes, sin specs y sin estado de flujo.

```bash
# En el repositorio de código
npx wrxn-reversa install --role=satellite

# En el hub
npx wrxn-reversa repo add web ../shop-web
npx wrxn-reversa repo list
```

El instalador pregunta el rol del repositorio; `standalone` es el valor por defecto y la respuesta recomendada.
Un satélite recibe las skills, la tarjeta del trabajador en los archivos de instrucciones, `.reversa/state.json` con `role: "satellite"`, la política de edición del legado y `.reversa/hooks/`.
No recibe `plan.md`, `hooks.yml`, `setup.json`, `config.toml`, `config.user.toml`, plantillas del forward ni carpeta de specs.
La tarjeta del trabajador reemplaza la tarjeta de enrutamiento: ningún flujo Reversa empieza en un satélite.
En un satélite, `.reversa/` es la única carpeta de Reversa.

`repo add <id> <ruta>` verifica que la ruta es un repositorio Git con una instalación satélite de la misma versión de paquete que el hub.
Escribe el `.reversa/repositories.json` del hub y el bloque `coordinator` del `.reversa/state.json` del satélite.
El ID tiene de 2 a 32 letras minúsculas, dígitos o guiones y empieza con una letra; `hub` está reservado.
Un idioma de skills distinto está permitido y se informa.
`repo list` informa un satélite con otra versión, un satélite que cambió de lugar y un satélite con archivos de skill distintos del paquete.
`repo remove <id>` elimina el registro y el bloque `coordinator` del satélite.
Solo el dueño cambia `.reversa/repositories.json`; los agentes le dan al dueño el comando a ejecutar.

`role set satellite` convierte una instalación standalone existente en satélite.
El comando se rechaza mientras el repositorio tiene estado de flujo: un flujo activo, fases concluidas o una carpeta de salida de Reversa.
`role set standalone` pide confirmación y recomienda mantener el satélite.
El hub guarda los registros de despacho de las delegaciones coordinadas en `.reversa/context/delegations/`, que el instalador mantiene fuera de Git.
