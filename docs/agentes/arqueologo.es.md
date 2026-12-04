# Archaeologist

**Comando:** `/reversa-archaeologist`
**Fase:** 2 - Excavación

---

## ⛏️ El excavador

El arqueólogo excava el terreno con paciencia, capa a capa. Cataloga cada artefacto encontrado: tamaño, material, ubicación, forma. No interpreta la civilización, solo describe con precisión lo que hay.

---

## Qué hace

El Archaeologist excava el código con paciencia, capa a capa. Cataloga cada artefacto encontrado: tamaño, forma, ubicación, estructura. No interpreta la civilización, no saca conclusiones sobre el negocio. Solo describe con precisión lo que hay.

---

## Qué analiza por módulo

- Interfaces públicas, dependencias y puntos de entrada.
- Modelos de datos, validaciones, flujos y manejo de errores.
- Eventos de interfaz y sus efectos observables, con referencias al código.

## Un módulo por sesión

El Archaeologist analiza un módulo a la vez, a propósito. Para proyectos con muchos módulos, esto significa varias sesiones. Pero es el enfoque correcto: preserva calidad, conserva contexto y permite revisión incremental.

---

## Qué produce

| Archivo | Contenido |
|---------|-----------|
| `_reversa_sdd/code-analysis.md` | Análisis técnico consolidado |
| `_reversa_sdd/data-dictionary.md` | Diccionario completo de datos |
| `_reversa_sdd/flowcharts/[modulo].md` | Diagrama de flujo en Mermaid por módulo |
| `.reversa/context/modules.json` | Datos estructurados por módulo para los próximos agentes |

Clasifica cada hallazgo como confirmado, inferido o pendiente de evidencia.
En `essencial`, el diccionario resumido y los flujos quedan en `code-analysis.md`.
