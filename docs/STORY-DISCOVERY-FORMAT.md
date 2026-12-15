# Story Discovery import format

**Copy Discovery Prompt** produces a request that includes this format. **Import AI Response** accepts it from any assistant, with or without a ``` code block around it.

```json
{
  "reply": "A short answer",
  "cards": [
    {
      "title": "The Glass Orchard",
      "premise": "Two to four sentences.",
      "genre": "Fantasy",
      "hook": "One line",
      "type": "Fiction",
      "details": "",
      "durationSeconds": 60,
      "revises": 0
    }
  ]
}
```

| Field | Rule |
|---|---|
| `title`, `premise`, `type` | Required. A card without them is left out, and the screen says how many. |
| `type` | `Fiction`, `Fact-based`, `Folklore` or `Adaptation`. |
| `genre`, `hook`, `details` | Optional text. |
| `durationSeconds` | 0–600; 0 means not stated. |
| `revises` | The number of an earlier card this one changes, or 0. |

## Research answers

In Research mode the copied prompt also asks for findings and sources.

```json
{
  "reply": "A short answer",
  "findings": [{ "claim": "What a source states", "kind": "Fact", "sources": ["https://example.org/page"] }],
  "cards": [{ "title": "…", "premise": "…", "type": "Fact-based", "sources": ["https://example.org/page"] }]
}
```

`kind` is `Fact`, `Folklore` or `Speculation`; a Fact with no link is shown as Unverified. Only `http` and `https` links are kept, and they are marked "not checked": WanderHub did not search for them.

At most 6 cards, 8 findings and 60,000 characters. An answer in any other form is saved as plain text. **Check answer** shows what will be kept before anything is saved, so the text can be corrected first.
