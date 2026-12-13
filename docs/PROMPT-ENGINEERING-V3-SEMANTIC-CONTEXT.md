# Prompt Engineering V3 — Semantic Context Contract

Phase 2 introduces an ephemeral, deterministic visual context adapter over existing identity, plan, state, and frame data. It adds no plan fields, persistence, schema migration, independent planner, state selection, or prompt-generation service.

## Contract

`app/shared/visual-context.ts` exports `ResolvedVisualContext` and adapters for reference and full-frame inputs. Details carry their authored value, required/optional/unresolved status, source scope, source ID/field where available, and an authored flag. Context also groups the asset, active state, subjects, canonical and active appearance, visibility, placement, composition, lighting, atmosphere, style-registry version, positive and negative constraints, required text, continuity, provenance, and unresolved ambiguities.

The `source` projection preserves the exact adapted description, fields, and frame fragments. Formatters can use the shared resolution without paraphrasing authored values or changing prompt behavior. Missing details remain absent or explicitly `unspecified`; the adapter does not infer creative content.

## Integration

| Path | Shared adapter use |
|---|---|
| Native identity reference | `referencePromptPlan` resolves the reference source before calling the existing native formatter. |
| External identity reference | `compileExternalReferenceImage` resolves the same source shape before using its external formatter. |
| Native full-frame compilation | `resolveFullFrameVisual` attaches an ephemeral context built from its resolved fragments, visible identities, subject-state overrides, style, and constraints. |
| External opening/keyframe copy | The sequence asset planner passes that same context object into `compileExternalFrameImage`; the external formatter uses the context's source fragments and retains current attachment/identity formatting. |

The native positive/negative assembly and ComfyUI request payload are unchanged. The context stays outside the saved compiler receipt and approval fingerprint. No endpoint or project record was changed.

## Source and ambiguity rules

* Identity fields and descriptions retain identity provenance; manual positive/negative overrides retain manual-prompt provenance; shot fragments retain shot/state provenance.
* Appearance overrides are represented only when an existing explicit override was supplied.
* Visible, partially visible, concealed, and unspecified are represented from explicit visibility wording where available; unknown visibility stays unspecified.
* Existing full-frame blocking conflicts are exposed as context ambiguities, not silently resolved.
* Style is named as approved by the current input and tied to the current style-registry version; the adapter does not add style instructions.
* This phase does not reconcile contradictions or reorder text. Those are later phase scopes.

## Verification and limits

`tests/visual-context.test.mjs` covers source preservation, provenance scopes, selected appearance overrides, frame identity/state mapping, authored lighting/style, absent values, and deterministic reference compilation paths. The 324-case native reference snapshot still passes exactly. The focused reference, external prompt, and full-frame production suites passed: 53 tests, 0 failures. `npm run typecheck` and `git diff --check` passed.

The adapter is an initial contract and currently uses generic record maps for several categories. Some identity source IDs are unavailable on legacy reference call sites and use the asset name only as an ephemeral subject key. It does not yet classify all legacy free text, validate semantic conflicts, resolve appearance state, or make composition/lighting policy decisions. No generation, project mutation, or live artistic comparison was performed.
