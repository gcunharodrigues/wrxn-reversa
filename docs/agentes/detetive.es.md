# Detective

**Comando:** `/reversa-detective`
**Fase:** 3 - Interpretación

---

## 🔍 Sherlock Holmes

Sherlock Holmes llega después del arqueólogo. Mira los artefactos catalogados y pregunta: *"¿Por qué está esto aquí? ¿Quién lo puso? ¿Qué revela sobre quién vivió aquí?"* No excava. Interpreta.

---

## Qué hace

El Detective llega después del Arqueólogo. Mira todo lo catalogado y pregunta: *"¿Pero por qué está esto aquí? ¿Quién puso esto? ¿Qué revela sobre quién construyó este sistema?"*

No excava más código. Interpreta lo que fue excavado. Es el especialista en extraer conocimiento tácito que nunca fue documentado: reglas de negocio en condicionales, decisiones arquitectónicas que solo existen en el historial de git, restricciones en validaciones sin ningún comentario.

---

## Qué analiza

- Historial de Git: decisiones técnicas y sus motivos cuando hay evidencia.
- Reglas implícitas: validaciones, casos especiales y restricciones del dominio.
- Estados y permisos: transiciones por evento, roles y acciones permitidas.

Marca las conclusiones sin evidencia suficiente como inferencias o lagunas.
En `essencial`, solo genera máquinas de estado y permisos si el dominio los necesita, y omite los ADR.

## Qué produce

| Archivo | Contenido |
|---------|-----------|
| `_reversa_sdd/domain.md` | Glosario y reglas de dominio |
| `_reversa_sdd/state-machines.md` | Máquinas de estado en Mermaid |
| `_reversa_sdd/permissions.md` | Matriz de permisos |
| `_reversa_sdd/adrs/[numero]-[titulo].md` | Un ADR por decisión identificada |
