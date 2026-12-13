# External Prompt V2.1 Templates and Rules

These are deterministic structural rules, not new creative plans. Text is drawn from the approved plan and existing prompt sources; omitted information is not invented.

## Image prompts

- **Character:** objective and authored identity/appearance, framing and pose from the resolved state, shared style direction, then applicable exclusions. Unresolved conflicting ages or hair remain visible with a review finding.
- **Face:** same resolved character appearance and identity, with close framing for facial detail.
- **Environment:** authored location, layout, materials, atmosphere, lighting, occupancy and visibility are preserved. The formatter does not assume either an empty or populated location.
- **Object:** isolated asset composition excludes unrelated scene placement while retaining compound components and authored emissive/unlit conditions. Contradictory or underspecified states surface as findings.
- **Opening/keyframe:** use the requested approved state and actual aspect ratio. Previous frames may inform continuity but do not lock the new pose or camera composition. No intermediate state is fabricated.

## Video prompts

Video output is structured around the resolver's exact duration and available authored starting state, subject movement, environmental movement, camera direction, ending state, continuity and constraints. It does not embed full image-generation prompts. Explicit stillness is preserved; missing movement is a review warning. Dialogue does not imply a lip-sync guarantee.

## Style and exclusions

All 18 currently registered styles are supported. Registry language is rendered as direct artistic direction, and approved project direction is appended without exposing internal registry labels. Exclusions are collected once, normalized and deduplicated. Natural-language profiles receive one inline `Avoid` section; profiles supporting a distinct negative field receive it separately.

## Attachments

Manifests contain only applicable available approved/current assets, with exact version, filename, role/purpose and approval status. Labels in prompt instructions correspond to manifest entries. Unavailable references are omitted rather than described as attached. The workspace supports individual and batch downloads.

The mandatory V2.1 examples (12 supplied samples and Guest House Interior) were unavailable during implementation. These template rules were tested against existing repository fixtures only.
