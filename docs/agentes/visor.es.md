# Visor

**Comando:** `/reversa-visor`
**Fase:** Cualquiera

---

## 🖼️ El ilustrador forense

El ilustrador forense trabaja solo con imágenes. Recibe screenshots del sistema y reconstruye fielmente la interfaz: pantallas, formularios, flujos de navegación. No necesita que el sistema esté en ejecución. Solo las fotos.

---

## Qué hace

El ilustrador forense trabaja solo con imágenes. Le envías screenshots y él reconstruye fielmente lo que hay: pantallas, formularios, flujos de navegación, estados de interfaz. El sistema no necesita estar corriendo. Solo las fotos.

!!! info "Requiere soporte de imágenes"
    Visor solo funciona con modelos que aceptan imágenes como entrada. Claude, GPT-4o y Gemini lo soportan.

---

## Cómo se usa

Proporciona imágenes de las pantallas disponibles y contexto para vincularlas con su unidad.
Por pantalla, registra elementos visibles, navegación, campos, estados y evidencia.
Una captura fija no demuestra cuándo se guarda un campo; cita código o evidencia temporal para confirmar el disparador.

## Qué produce

| Archivo | Contenido |
|---------|-----------|
| `_reversa_sdd/ui/inventory.md` | Inventario completo de pantallas |
| `_reversa_sdd/ui/flow.md` | Flujo de navegación en Mermaid |
| `<output_folder>/<unit>/screens.md` | Spec por unidad, con una sección por pantalla |
