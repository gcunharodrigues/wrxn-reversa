# Code Forward Agents

Forward planifica e implementa cambios para el destino seleccionado.
El instalador incluye todas las skills de Forward.

## Cuándo usarlo

Coding exige un contexto: `architecture.md` y `domain.md` para el legado; `prd.md` y una spec en `sdd/` para un proyecto nuevo; o `migration/handoff.md` y `migration/target_architecture.md` para una migración completa.
Antes de implementar, consulta las decisiones aplicables en `stack.md`, el roadmap y las fuentes disponibles sobre dependencias.
Una decisión de stack pendiente bloquea el trabajo dependiente; la política en `.reversa/reversa-config.json` controla las escrituras en el código.

---

## Pipeline

```
/reversa-forward         (orquestador, detecta la etapa y sugiere el próximo skill)
        │
        ▼
/reversa-requirements     (marca puntos abiertos con [DÚVIDA])
        │
        ▼
/reversa-clarify          (opcional, resuelve [DÚVIDA])
        │
        ▼
/reversa-plan            (enfoque técnico como delta sobre el legado)
        │
        ▼
/reversa-to-do           (tareas atómicas, IDs, dependencias, paralelismo)
        │
        ▼
/reversa-audit           (opcional, cross-check requirements x roadmap x actions)
/reversa-quality         (opcional, calidad textual del requirements)
        │
        ▼
/reversa-coding          (ejecuta actions.md como código)
        │
        ▼
/reversa-add             (opcional y repetible, enmienda corta: spec primero, luego código)
        │
        ▼
/reversa-sync            (opcional, converge la entrega en _reversa_sdd/addenda/)
```

`/reversa-forward` detecta la etapa a partir de los archivos de la feature.
Usa `CONTINUAR` para avanzar en un flujo guiado; el comando no aprueba decisiones pendientes.
`/reversa-principles` corre separado, gestiona principios duraderos del proyecto.
`/reversa-resume` intercambia la feature activa por una pausada.

---

## Agentes

| Agente | Stage | Función |
|--------|-------|---------|
| `reversa-forward` | orchestrator | Detecta la etapa física de la feature activa en `_reversa_forward/` y sugiere el próximo skill del ciclo. No escribe artefactos, solo enruta. |
| `reversa-requirements` | requirements | Convierte la idea en `requirements.md` con las fuentes del destino seleccionado. |
| `reversa-clarify` | clarify | Hasta cinco preguntas dirigidas para resolver puntos abiertos del `requirements.md` e integrar las respuestas. |
| `reversa-plan` | plan | Esboza el enfoque técnico como delta sobre el legado: roadmap, investigation, data-delta, onboarding, interfaces. |
| `reversa-to-do` | to-do | Descompone el roadmap en acciones atómicas con IDs estables, dependencias y marcador de paralelismo. |
| `reversa-audit` | audit | Auditor estrictamente lector: contradicciones y lagunas entre requirements, roadmap y actions, con severidad reportada. |
| `reversa-quality` | quality | Revisa la claridad de la escritura del `requirements.md`. No verifica tests de implementación. |
| `reversa-coding` | coding | Ejecuta `actions.md` como código real, actualiza checkboxes y deja `legacy-impact.md` y `regression-watch.md`. |
| `reversa-add` | add | Opcional y repetible, después del coding. Enmienda corta en la feature entregada: registra en `## Emendas` en `requirements.md` e implementa en el mismo paso. Rechaza lo que exija dependencia nueva, cambio de schema o contrato, superficie pública nueva, camino de auth, o lo que esté fuera del alcance de la feature activa. |
| `reversa-sync` | sync | Opcional, después del coding. Destila la feature entregada en una adenda en `_reversa_sdd/addenda/`, manteniendo la extracción representativa hasta la siguiente re-extracción. No edita los artefactos originales. |
| `reversa-principles` | principles | Crea y mantiene principios duraderos del proyecto, separados de los requisitos de cada feature. |
| `reversa-resume` | resume | Retoma una feature pausada listada en `paused-features` de `active-requirements.json`. |

---

## Dónde caen los artefactos

El campo `forward_folder` de `.reversa/state.json` define la carpeta de cada feature. El campo `output_folder` indica dónde se guardan los archivos de contexto.

Los Code Forward Agents nunca tocan el código legado sin supervisión, ni editan los artefactos del Discovery Team. Consumen las salidas de Discovery y escriben dentro de la carpeta forward.

La única excepción es `/reversa-sync`, que escribe en `_reversa_sdd/addenda/` — una carpeta nueva, creada solo para las adendas post-entrega. Los artefactos originales de la extracción (`architecture.md`, `domain.md`, specs) quedan intactos; la adenda solo apunta a las secciones que quedaron desfasadas.
