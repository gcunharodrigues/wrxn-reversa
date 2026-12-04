# Architect

**Comando:** `/reversa-architect`
**Fase:** 3 - Interpretación

---

## 📐 El cartógrafo

El cartógrafo visita un territorio y produce mapas formales: plano, mapa de elevación, plano estructural. Alguien que nunca estuvo allí puede entender todo mirando los mapas.

---

## Qué hace

El Architect visita el territorio excavado e interpretado y produce mapas formales. La idea es que alguien que nunca pisó el proyecto pueda entender la estructura completa solo mirando lo que el Arquitecto produjo.

Trabaja junto al Detective en la Fase 3. Mientras el Detective extrae el *por qué*, el Arquitecto sintetiza el *cómo*.

---

## Qué analiza

- El contexto C4 identifica actores y sistemas externos; los niveles de contenedores y componentes describen sus límites y relaciones.
- El ERD documenta entidades y relaciones. El análisis también recoge integraciones, deuda técnica e impacto entre módulos.
- En `essencial`, el ERD resumido va en `architecture.md` cuando hay menos de cinco entidades.

## Qué produce

| Archivo | Contenido |
|---------|-----------|
| `_reversa_sdd/architecture.md` | Visión arquitectónica general |
| `_reversa_sdd/c4-context.md` | Diagrama C4: Contexto |
| `_reversa_sdd/c4-containers.md` | Diagrama C4: Containers |
| `_reversa_sdd/c4-components.md` | Diagrama C4: Componentes |
| `_reversa_sdd/erd-complete.md` | ERD completo en Mermaid |
| `_reversa_sdd/traceability/spec-impact-matrix.md` | Matriz de impacto |
| `<output_folder>/stack.md` | Stack detectado por capa, incluso en `essencial` |
| `<output_folder>/interaction-conventions.md` | Convenciones observables si hay interfaz |

Los diagramas de contenedores y componentes, el ERD completo y la matriz de impacto se generan desde `completo`.
