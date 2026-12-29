# traces.json

`traces.json` defines trace leveling priority groups for one build.

```txt
src/content/<type>/<rarity>/<character>/<build>/traces.json
```

## Expected Shape

```json
{
  "notes": [
    {
      "en": "Notes go here."
    }
  ],
  "traces": [
    {
      "items": [
        {
          "name": "basic"
        }
      ]
    },
    {
      "approx": true,
      "items": [
        {
          "name": "skill"
        },
        {
          "name": "ultimate"
        },
        {
          "name": "talent"
        }
      ]
    }
  ]
}
```

## Fields

- `traces`: Ordered priority groups. (Use `"traces"`, not old `"talents"`.)
- `notes`: Optional section-level notes.
- `traces[].items`: Traces in the same priority position. Multiple items
  render on one line with `=`.
- `traces[].approx`: Optional boolean. Use `true` when multiple traces are
  close alternatives instead of exactly equal. Later items render below the
  numbered line with `≈`.
- `traces[].name` / `items[].name`: Trace ID. Standard IDs are `basic` (note:
  older docs also mention `ba` from `src/i18n/<lang>/traces.json`), `skill`,
  `ultimate`, and `talent`.
- `items[].note`: Optional localized editorial note. Adds a `ⓘ` marker beside
  the trace and renders in the trace notes section.

## Notes

- Use trace IDs instead of display names whenever possible.
- Existing display strings such as `"Basic ATK"` still work, but they are not
  translated.
- Adding `note` to a trace automatically adds a `ⓘ` marker next to that trace
  in the trace priority list.
- Notes support Markdown and inline translation tokens such as
  `[[ability:skill]]`.

## Equal Priority

Use multiple items in the same priority group when traces should be leveled
equally:

```json
{
  "traces": [
    {
      "items": [
        {
          "name": "ultimate"
        },
        {
          "name": "skill",
          "note": {
            "en": "Prioritize [[ability:skill]] first if this character is mainly used for shielding.",
            "fr": "Priorisez le [[ability:skill]] si ce personnage est surtout utilise pour son bouclier."
          }
        }
      ]
    }
  ]
}
```

This renders as:

```txt
1. Burst = Skill*
```

*(Note: some legacy examples used `"talents"` as the top-level key and
`talents.json` as the filename; for current HSR build content, always use
`traces.json` with `"traces": []`.)*

## Approximate Priority

Use `approx: true` when later traces should render as approximate alternatives:

```json
{
  "traces": [
    {
      "approx": true,
      "items": [
        {
          "name": "skill"
        },
        {
          "name": "ba"
        }
      ]
    }
  ]
}
```

This renders as:

```txt
1. Skill
≈ Basic ATK
```

## Translated Note Example

```json
{
  "name": "skill",
  "note": {
    "en": "Level [[ability:skill]] first if most of the build's damage comes from it.",
    "fr": "Montez l'[[ability:skill]] en premier si la majorite des degats du build viennent de lui."
  }
}
```

## Copy-Paste Template

```json
{
  "traces": [
    { "items": [{ "name": "skill" }] },
    { "items": [{ "name": "ultimate" }] },
    { "items": [{ "name": "talent" }] },
    { "items": [{ "name": "basic" }] }
  ]
}
```
