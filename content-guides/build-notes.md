# build-notes.json

`build-notes.json` defines the translated build title, the optional "best build"
badge, build-level editorial notes, and optional calculation credits.

```txt
src/content/<type>/<rarity>/<character>/<build>/build-notes.json
```

## Expected Shape

```json
{
  "best": true,
  "name": {
    "en": "[[type:lightning]] DPS",
    "fr": "DPS [[type:lightning]]"
  },
  "relic": {
    "link": "https://example.com/relic-calculation",
    "author": "AuthorName"
  },
  "light_cones": [
    {
      "link": "https://example.com/light-cone-calculation-a",
      "author": "AuthorName",
      "detail": "single target"
    },
    {
      "link": "https://example.com/light-cone-calculation-b",
      "author": "OtherAuthor"
    }
  ],
  "talent": {
    "link": "https://example.com/trace-calculation",
    "author": "AuthorName"
  },
  "global": {
    "link": "https://example.com/all-calculations",
    "author": "AuthorName"
  },
  "notes": [
    {
      "en": "Use **Markdown** and [[character:silver-wolf]] here.",
      "fr": "Utilisez **Markdown** et [[character:silver-wolf]] ici."
    }
  ]
}
```

### Minimal Example

```json
{
  "best": true,
  "name": {
    "en": "Support"
  }
}
```

### Full Example

```json
{
  "best": true,
  "name": {
    "en": "Support"
  },
  "notes": [
    {
      "en": "This build focuses on fast debuff application and team utility."
    },
    {
      "en": "Prioritize the listed SPD target before investing heavily into defensive substats."
    }
  ]
}
```

## Fields

- `name`: Optional localized build title object.
  - `en` is the fallback title.
  - Other language keys are optional (e.g., `"name": { "en": "Support", "fr": "Soutien" }`).
  - Supports inline translation tokens.
  - If `name` is missing, the site falls back to the build folder name.
- `best`: Optional boolean. Use `true` for the role/build the character best
  excels at. This shows a badge on the closed build card header and selects
  which build opens by default.
  - For alternate builds, omit `best` or set `"best": false`.
  - If no build has `"best": true`, the site falls back to the first discovered
    build.
  - Normally, a multi-build character should have **exactly one** build marked
    `"best": true`.
- `relic` or `relics`: Optional detailed relic calculation credit.
- `light_cones`: Optional detailed weapon calculation credit.
- `trace` or `traces` (or `talent`): Optional detailed talent calculation credit.
- `global`: Optional detailed calculation credit for the whole build.
- `notes`: Array of localized editorial note objects.
  - Each note item must include `en`. The requested language falls back to `en`.
  - Supports Markdown and inline translation tokens.
  - Build-level notes do not add a `ⓘ` marker because they are not attached to
    one specific item.

## Detailed Calculation Credits

Use these optional objects to show detailed calculation links at the top of the
Notes card. Each category can be either one credit object or an array of credit
objects.

Useful keys include `light_cones`, `relic`, `relics`, `trace`, `traces`,
`talent`, and `global`.

```json
{
  "global": [
    {
      "tag": "character-calculations",
      "author": "coffinn",
      "link": "https://example.com/calcs",
      "detail": "Character calculations"
    },
    {
      "tag": "investment-chart",
      "author": "houseplantofficial",
      "link": "https://imgur.com/a/Cn0nbGf",
      "detail": "Investment Chart"
    },
    {
      "tag": "team-guide",
      "author": "GuideAuthor",
      "link": "https://example.com/teams",
      "detail": "Team guide"
    }
  ]
}
```

Each object has:

- `tag`: Bolded hyperlinked category.
- `link`: URL opened by the detailed calculation link.
- `author`: Name shown after "Thank you to".
- `detail`: Optional text before the thank you note. Supports inline translation
  tokens.

For example:

```json
{
  "tag": "character-calculations",
  "author": "AuthorName!",
  "link": "https://example.com/calcs",
  "detail": "Character calculations"
}
```

renders as:

```txt
Character calculations - Thank you to AuthorName!
```

The current tags are:

- `character-calculations`
- `investment-chart`
- `team-guide`

Extended multi-category example:

```json
{
  "name": {
    "en": "Support"
  },
  "light_cones": {
    "link": "https://example.com/light-cone-calcs",
    "author": "ExampleAuthor",
    "detail": "Single-target comparison"
  },
  "relics": [
    {
      "link": "https://example.com/relic-calcs-a",
      "author": "ExampleAuthor",
      "detail": "4-Pc set comparison"
    },
    {
      "link": "https://example.com/relic-calcs-b",
      "author": "AnotherAuthor"
    }
  ],
  "traces": {
    "link": "https://example.com/trace-calcs",
    "author": "ExampleAuthor"
  },
  "global": {
    "link": "https://example.com/full-sheet",
    "author": "ExampleAuthor",
    "detail": "Full build calculations"
  }
}
```

## Build-Level Notes

Use this shape for regular build notes:

```json
{
  "notes": [
    {
      "en": "Required English fallback.",
      "fr": "Optional French translation."
    }
  ]
}
```

Example with Markdown, inline translation tokens, and multiple languages:

```json
{
  "notes": [
    {
      "en": "[[character:kafka]] needs enough [[stat:spd]] to act twice in the first cycle.",
      "fr": "[[character:kafka]] a besoin d'assez de [[stat:spd]] pour utiliser son dechainement a chaque rotation.",
      "es": "[[character:kafka]] necesita suficiente [[stat:spd]] para usar su definitiva en cada rotacion."
    }
  ]
}
```

`en` is required. Other language keys are optional. If a translation is missing,
the site uses the English version.

## Copy-Paste Template

```json
{
  "best": false,
  "name": {
    "en": "Build Name"
  },
  "notes": [
    {
      "en": "Optional build-wide note."
    }
  ]
}
```

For an alternate build, omit `"best"` (or leave it `false`) and keep
`"best": true` only on the primary build.
