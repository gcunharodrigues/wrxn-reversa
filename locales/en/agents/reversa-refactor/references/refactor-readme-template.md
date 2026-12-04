# Code Quality Registry (Reversa Refactor)

> GENERATED / MANAGED by the Reversa Code Quality Agents team. This README holds the registry policies.
> The context folders and the transformation artifacts are created on demand.

## Policies

- `control_mode`: gated
  - `gated` (default): reading, analysis, measurement, and behavior proof flow without approval. EVERY step that touches the project code goes through a gate with an approved diff.
  - `supervised`: the agent may apply low-risk transformations that are already proven, with a notice; high risk still goes through a gate.
  - `autonomous`: applies automatically whatever is 🟢 and proven. Even here a gate is mandatory for: removing code, changing the effective spec, sending material to an external harness, a destructive operation.
- `safety_net_policy`: require-characterization
  - `require-characterization` (default): a transformation that changes structure or logic requires a safety net (existing tests + characterization) green before and after.
  - `allow-unproven`: allows a transformation without a net, always downgraded to 🔴 and marked as having no mechanical proof in the record.

## Registry invariant

No transformation changes observable behavior. Whatever does not prove preservation stops at the gate. Every applied transformation is reversible through the stored diff.

## Structure

```
_reversa_refactor/
  README.md                         (this file)
  <context>/                         (feature, module, or use case)
    opportunities/                   (detected opportunities, one per file)
    transformations/
      OPP-<date>-<suffix>-<slug>/
        plan.html                    (visual report of the plan, before touching a file)
        safety-net/                  (characterization tests + green/red result)
        before-after/                (evidence: measurement, equivalence proof, death proof)
        CHG-NNN.diff                 (applied diffs, source of reversal)
        transformation.md            (record according to opportunity-schema.md)
    generated/                       (regenerable index and catalog, never edited by hand)
```
