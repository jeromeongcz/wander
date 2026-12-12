# External Prompt Compiler V2 image templates

Status: Phases 1–3 merged in PR #146; Phases 4–6 implemented on `feature/external-prompt-v2-p4-6`. Prompts are deterministic text and have not been artistically evaluated in an external generator.

## Shared style direction

The template formatter reads the selected style from the authoritative `app/shared/rendering-styles.ts` registry. It includes the registry’s current positive guidance and negative phrases, recording the registry version. Optional saved project visual-theme direction is labeled separately as project-approved direction. It does not coerce styles or synthesize style-specific traits. People-free object and environment references use the same resolver with people-specific phrases filtered out.

Unknown historical style names remain visible and receive a review warning. The compiler does not silently substitute Illustrated, Anime, Painterly or another current style.

## Character reference

Sections: generation objective; identity/name/description; ethnicity, age and facial features; hair; body proportions; clothing; accessories; other saved character details; neutral full-body composition; quality requirements; actual project aspect ratio when available; exclusions.

The static-reference composition uses the plan’s proposed neutral standing pose, face-visible full body, and plain studio background. Only populated, authored appearance fields are included. Object/environment instructions are not added.

## Face reference

Sections: close-up face-reference objective; shared character identity/name/description; ethnicity, age and facial features; hair; other supplied visible identity details; head-and-shoulders frontal composition; quality requirements; actual aspect ratio; exclusions.

The face route uses the linked character’s identity fields already resolved by the existing requirement system. It does not copy body, clothing or studio-pose requirements into the close-up when those are not visible.

## Environment reference

Sections: location name/description; architecture; saved layout, perspective and location details; materials/environmental details; atmosphere, lighting, palette and landscape; additional authored location details; empty wide composition; actual aspect ratio; exclusions.

The empty-environment default does not add people. It retains user-authored location information without adding architecture, materials, atmosphere or camera direction that was not supplied.

## Object reference

Sections: object name/identity; saved shape, construction and distinctive details; materials and colors; supplied viewing angle; additional authored object details; isolated studio composition; actual aspect ratio; exclusions.

The compiler omits saved `Relative scale`/handling from isolated-object copy. It also removes location-placement sentences only when the deterministic placement patterns identify them (for example, “installed in a guest room”). Each omission returns an informational warning with the exact text and a suggestion to keep scene placement in scene artwork. Other clauses remain authored and are not rewritten.

The default shows one complete object, isolated against a neutral studio background with soft even lighting. These are template defaults from the approved proposal; the result separates them from saved object details. It does not apply expressive-face/anatomy instructions to an object.

## Overrides and diagnostics

Saved manual positive text is copied byte-for-byte; compiled template/style/format text is not appended. A saved negative override is preserved byte-for-byte. When only a positive manual override exists, the existing generated default negative guidance remains separate, matching the legacy override semantics. A note tells the user that the compiled positive context was not added.

Deterministic review warnings flag missing asset details and a limited set of conflicting age, hair-color and youthful/wrinkled face wording. The formatter does not guess a state. It accepts an explicitly selected existing per-shot state; that state replaces mutable base appearance/clothing fields that it overrides, while unchanged identity fields remain. No schema is added. State selection is available to the external-prompt endpoint through an existing sequence and occurrence ID; the current reference copy surface does not yet have a picker.

Readable-text requests suppress only the generic “text” exclusion. No prompt is truncated to an arbitrary word or character count. The compiler returns the project aspect ratio as metadata and states it in the prompt only when supplied by the actual project record.

## Opening frames and keyframes (Phase 5)

`app/shared/external-prompts/frame.ts` formats the existing planner's resolved full-frame specification, state direction, visible identity data, schedule timestamp, previous approved state and actual project format. It does not build a second planner. State-specific appearance overrides replace conflicting mutable base fields in the external frame identity section. Keyframes call out the current state and previous state; no intermediate pose is synthesized. Native prompts are unchanged.

## Attachments (Phase 6)

The current shot-aware `libraryReferenceIds` are resolved to exact approved library-entry versions and their current asset IDs. Available current entries receive deterministic filenames, subject/role/purpose labels and individual or batch download links in the existing Prompt & Attachments dialog. Outdated, missing or unapproved entries are omitted with an informational warning. Copying states that files must be attached separately. The populated manifest and download controls still need browser verification.
