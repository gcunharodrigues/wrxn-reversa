# CLI

Reversa tiene un CLI simple para gestionar la instalación y el ciclo de vida de los agentes en tu proyecto. Todos los comandos se ejecutan con `npx wrxn-reversa` en la raíz del proyecto.

---

## Comportamiento inicial

Al iniciar y antes de mostrar el logo ASCII de Reversa, el CLI debe limpiar la pantalla del terminal. El logo debe aparecer en la parte superior del terminal, sin contenido anterior encima.

La firma `by sandeco` debe aparecer en blanco en la última línea del arte, después de un margen a la derecha del final del `Reversa` grande. No debe quedar flotando a media altura del logo.

Formato esperado:

```text
  ______
  | ___ \
  | |_/ /_____   _____ _ __ ___  __ _
  |    // _ \ \ / / _ \ '__/ __|/ _` |
  | |\ \  __/\ V /  __/ |  \__ \ (_| |
  \_| \_\___| \_/ \___|_|  |___/\__,_|  by sandeco

  AI-Powered Reverse Engineering Framework
```

---

## Comandos disponibles

### `install`

```bash
npx wrxn-reversa install
```

Instala Reversa en el proyecto heredado actual. Detecta los motores presentes, pregunta tus preferencias y crea toda la estructura necesaria.

Úsalo una vez, en la raíz del proyecto que quieres analizar.

#### Layout del menú de instalación

El instalador debe tratar el menú como la interfaz principal, no como un volcado de texto. Las preguntas deben estar numeradas, tener una línea en blanco antes de la pregunta y, cuando haya opciones, una línea en blanco entre la pregunta y la lista.

Después de que el usuario confirma una pregunta de selección múltiple, el CLI no debe imprimir todos los elementos seleccionados en una sola línea continua. Esto queda prohibido porque genera un párrafo largo e ilegible. Usa una de estas alternativas:

- No renderizar la selección completa y avanzar a la siguiente pregunta.
- Renderizar un resumen corto, una línea por equipo.

El instalador incluye las 79 skills y muestra el total por cada uno de los 11 equipos. Selecciona motores, no equipos ni skills individuales.

---

### `status`

```bash
npx wrxn-reversa status
```

Muestra el estado actual del análisis: qué fase está en curso, qué agentes ya corrieron, qué falta completar.

Útil para tener una visión rápida antes de retomar una sesión.

---

### `update`

```bash
npx wrxn-reversa@latest update
```

Aplica las skills y los archivos del paquete en ejecución.
Usa `npx wrxn-reversa@latest update` para solicitar la versión publicada más reciente.
Ejecuta el comando en un terminal interactivo y confirma la vista previa.
Una actualización correcta termina con `Updated Reversa from <versión anterior> to <versión nueva>.`
Si no escribe nada, la última línea indica el motivo y el comando devuelve un código distinto de cero.
Si hay un flujo activo, pide a su sesión que guarde el progreso y lo libere antes de ejecutar el comando otra vez.
El comando restaura los archivos ausentes y actualiza las reglas administradas.
Un archivo `CLAUDE.md` que solo importa `AGENTS.md` queda intacto.
Usa `--keep-edits` para conservar los cambios locales.
Usa `--impeccable=skip` para dejar Impeccable intacto, o `--impeccable=4.7.0` para fijar esa versión ya instalada.
Las dos opciones se mantienen en las actualizaciones futuras y en `add-engine`.
Usa `--impeccable=bundled` para volver a usar la versión del paquete.

---

### `add-engine`

```bash
npx wrxn-reversa add-engine
```

Agrega soporte para un motor de IA que no estaba presente cuando instalaste.

---

### `uninstall`

```bash
npx wrxn-reversa uninstall
```

Elimina los archivos intactos de la instalación y sus metadatos.
El comando conserva las ediciones locales, los archivos sin registrar y la configuración del proyecto.
Pide una confirmación separada antes de eliminar la carpeta de especificaciones.

---

### `role set`

```bash
npx wrxn-reversa role set satellite
npx wrxn-reversa role set standalone
```

Cambia el rol de una instalación existente y reescribe la tarjeta de Reversa según ese rol.
`install --role=satellite` define el rol de una instalación nueva; `install` sobre una instalación existente conserva su rol.
`role set satellite` se rechaza mientras el repositorio tiene estado de flujo.
Consulta [Instalación](instalacao.md) para hubs y satélites.

---

### `repo`

```bash
npx wrxn-reversa repo add <id> <ruta>
npx wrxn-reversa repo remove <id>
npx wrxn-reversa repo list
```

Ejecuta estos comandos en el hub.
Gestionan `.reversa/repositories.json` y el bloque `coordinator` de cada satélite.
`repo list` informa un satélite con otra versión, un satélite que cambió de lugar y archivos de skill editados.
