# light-cones.json

`light-cones.json` defines ranked light cone recommendations for one build.

```txt
src/content/<type>/<rarity>/<character>/<build>/light-cones.json
```

## Expected Shape

```json
{
  "notes": [
    {
      "en": "Light cone rankings assume the listed team."
    }
  ],
  "light_cones": [
    {
      "items": [
        "a-grounded-ascent",
        {
          "name": "past-and-future",
          "superimposition": 5
        }
      ]
    }
  ],
  "conditional": [
    {
      "name": "dance-dance-dance",
      "note": {
        "en": "Can be used in niche rotations."
      }
    }
  ]
}
```

## Fields

- `light_cones`: Ordered ranking groups (top to bottom).
- `notes`: Optional section-level notes shown under the Light Cone notes
  section (without attaching `ⓘ` to one specific item).
- `light_cones[].items`: Light cones in the same ranking position.
- `items[]`: Light cone i18n IDs or aliases, either as plain strings or as
  objects.
- `items[].name`: Light cone i18n ID or alias (kebab-case ID, not display
  name). Required when the item needs an object for `superimposition` or `note`.
- `items[].superimposition`: Optional superimposition rank. Use a number for
  exact refinements (such as `1` for S1 or `5` for S5), or a string for ranges
  (such as `"3+"` or `"4+"`).
- `items[].note`: Optional localized editorial note. Adds a `ⓘ` marker beside
  the light cone and renders in the light cone notes section.
- `conditional`: Optional unranked light cone list shown below the ranking under
  `Conditional (See Notes):`.

## Ranked Light Cones

Each entry in `light_cones` is one ranking position (the first object is Rank 1,
the second is Rank 2, and so on).

Use one item for a normal ranking:

```json
{
  "light_cones": [
    {
      "items": [
        {
          "name": "incessant-rain",
          "superimposition": 1
        }
      ]
    },
    {
      "items": [
        {
          "name": "before-the-tutorial-mission-starts",
          "superimposition": 5
        }
      ]
    }
  ]
}
```

This renders as:

```txt
1. Incessant Rain (5 ★) [S1]
2. Before the Tutorial Mission Starts (4 ★) [S5]
```

Use multiple items in the same `items` array when light cones are close enough to
share the same ranking position. The first item keeps the rank number, and later
items render as approximate alternatives with `≈`.

```json
{
  "items": ["incessant-rain", "before-the-tutorial-mission-starts"]
}
```

This renders as:

```txt
1. Incessant Rain (5 ★)
≈ Before the Tutorial Mission Starts (4 ★)
```

With explicit superimpositions:

```json
{
  "light_cones": [
    {
      "items": [
        {
          "name": "light-cone-a",
          "superimposition": 1
        },
        {
          "name": "light-cone-b",
          "superimposition": 5
        }
      ]
    }
  ]
}
```

## Conditional Light Cones

Use `conditional` for light cones that are only recommended under special
conditions explained in the notes. Conditional recommendations should usually
have a `note` explaining the condition.

Conditional weapons use the same item fields as ranked weapons:

```json
{
  "light_cones": [
    {
      "items": [
        {
          "name": "main-option",
          "superimposition": 1
        }
      ]
    }
  ],
  "conditional": [
    {
      "name": "in-pursuit-of-the-wind",
      "note": {
        "en": "Only valuable in Super Break teams."
      }
    },
    {
      "name": "conditional-option",
      "superimposition": 5,
      "note": {
        "en": "Use only when its passive can be activated consistently."
      }
    }
  ]
}
```

## Notes

- Light cone rarity, stats, and passive data are pulled from
  `src/data/light-cones/<light-cone-path>.json`, where `<light-cone-path>`
  comes from the character's `metadata.json` `path` field. Build
  `light-cones.json` files should list light cone IDs, superimpositions, and
  notes only.
- Use the Light Cone's kebab-case ID from the shared Light Cone data, not its
  display name (e.g., `"before-the-tutorial-mission-starts"`, not
  `"Before the Tutorial Mission Starts"`).
- Light cone aliases from `src/data/translation-aliases.json` can be used in
  `items[]` or `items[].name`, such as `"bttms"` for
  `"before-the-tutorial-mission-starts"`.
- When adding a light cone that is not in the shared light cone data yet, add it
  to the matching file (`abundance.json`, `destruction.json`, `erudition.json`,
  `elation.json`, etc.) instead of adding `rarity` to the build.
- Adding `note` to a light cone automatically adds a `ⓘ` marker next to that
  light cone in the light cone ranking list.
- `note` must include `en` because it is the fallback if no other translation
  was provided.
- Notes support Markdown, such as `**bold text**`, and inline translation
  tokens, such as `[[light-cone:bttms]]`.

### Section-Level Note Example

```json
{
  "notes": [
    {
      "en": "These rankings assume the character is used in a standard endgame team."
    }
  ],
  "light_cones": []
}
```

### Item Note Example

```json
{
  "name": "incessant-rain",
  "superimposition": 1,
  "note": {
    "en": "Preferred when the extra Effect Hit Rate and debuff utility are useful."
  }
}
```

### Translated Note Example

```json
{
  "name": "before-the-tutorial-mission-starts",
  "note": {
    "en": "Useful when the wearer needs extra energy.",
    "fr": "This is the same note in french source: trust me bro."
  }
}
```

## Common Mistakes

- **Wrong key:** Use `"light_cones"`, not `"lightcones"` or old terminology
  such as `"weapons"`.
- **Display name instead of ID:** Use `"before-the-tutorial-mission-starts"`,
  not `"Before the Tutorial Mission Starts"`.

## Copy-Paste Template

```json
{
  "light_cones": [
    {
      "items": [
        {
          "name": "light-cone-id",
          "superimposition": 1
        }
      ]
    }
  ],
  "conditional": []
}
```
