# Content JSON Architecture

This folder documents the expected shape of the JSON files under `src/content`.
These files are for contributor to read and understand how the JSONs must be written for it to be interpreted and displayed properly on the website.

> This guide covers **build recommendations** under `src/content/`. Character
> kit data such as ability descriptions, Eidolons, base stats, Memosprites,
> alternate abilities, Elation abilities, Toughness Break values, and Global
> Passives lives under `src/data/characters/`

## Folder Layout

Character content is organized by type, rarity, character slug, then build slug:

```txt
src/content/<type>/<rarity>/<character>/<build>/
```

Example:

```txt
src/content/quantum/5/silver-wolf/support/
```

- `<type>` controls the character page theme color and the type filter on the
  home page.
- `<rarity>` controls the rarity filter on the home page.
- `<character>` is the character slug used in URLs and translation lookups.

Use stable lowercase slugs:

- Good: `silver-wolf`, `trailblazer-preservation`, `march-7th`
- Avoid: `Silver Wolf`, `Trailblazer: Preservation`, `March 7th`

Character metadata lives inside the character folder. Matching local images
mirror that path under `src/assets/character-assets`:

```txt
src/content/quantum/5/silver-wolf/metadata.json
src/assets/character-assets/quantum/5/silver-wolf/splash_art.png
src/assets/character-assets/quantum/5/silver-wolf/portrait.png
```

`metadata.json` is used for character display data and the home page character
filters.

### Images

The site renders character images only from local files under
`src/assets/character-assets` (WebP/local assets). Metadata image URLs are
ignored by the runtime.

The hosted files must be real images and must use `portrait.png` as the exact
name:

- Use the small character icon from the HoYoLab Battle Chronicles for `portrait`.
- Do not use fan wiki, cropped screenshots, or unofficial image links.

### Build Folders

Build-level files live inside each build folder:

```txt
src/content/quantum/5/silver-wolf/support/build-notes.json
src/content/quantum/5/silver-wolf/support/light-cones.json
src/content/quantum/5/silver-wolf/support/relic-mainstats.json
src/content/quantum/5/silver-wolf/support/relic-sets.json
src/content/quantum/5/silver-wolf/support/relic-substats.json
src/content/quantum/5/silver-wolf/support/recommended-stats.json
src/content/quantum/5/silver-wolf/support/traces.json
```

The site automatically treats **child directories inside the character folder as
builds**. You do not need to register each build in a separate list.

Use a stable lowercase slug for the build folder, such as `support`, `dps`,
`break-dps`, `sustain`, `hybrid`, `hypercarry`, or `sub-dps`. The folder name
is not the visible build title — the visible title comes from
`build-notes.json`.

## Character Defaults and Build Overrides

Build JSON files can be shared at the character level to avoid duplicating
common data across builds.

When the site loads a build JSON file, it checks in this order:

```txt
1. src/content/<type>/<rarity>/<character>/<build>/<file>.json
2. src/content/<type>/<rarity>/<character>/<file>.json
```

If the build folder contains the file, that build-specific file is used. If the
build folder does not contain the file, the character-level file is used as the
default.

This is useful when multiple builds share the same values. For example, if two
Silver Wolf builds use the same relic Main Stats, place the shared file here:

```txt
src/content/quantum/5/silver-wolf/relic-mainstats.json
```

Then only add this file inside a specific build folder when that build needs to
override the shared defaults:

```txt
src/content/quantum/5/silver-wolf/support/relic-mainstats.json
```

This default-and-override behavior applies to build data loaded through the
content loader, including:

- `build-notes.json`
- `light-cones.json`
- `relic-mainstats.json`
- `relic-sets.json`
- `relic-substats.json`
- `recommended-stats.json`
- `traces.json`

### Multi-Build Workflow

When adding a second or third build, compare the builds before copying every
file:

- Are the Light Cones different?
- Are the Relics different?
- Are the Main Stats different?
- Are the substats different?
- Are the Recommended Stats different?
- Are the Trace priorities different?

Good candidates for character-level defaults: `relic-mainstats.json`,
`relic-substats.json`, `recommended-stats.json`, and `traces.json`.

**When not to share:** Do not share a file just because the current values
happen to be similar. If two builds have different playstyle goals and are
likely to diverge later, keeping separate files makes maintenance clearer.

## Shared Rules

- Folder names are stable slugs and should not be translated.
- Gameplay names usually use IDs from `src/i18n/<lang>/*.json`. Do not use
  display names as IDs (e.g., use `"sprightly-vonwacq"`, `"spd"`, `"skill"`, not
  `"Sprightly Vonwacq"`, `"Speed"`, `"Skill"`).
- Light cone rarity, stats, and passive data live in
  `src/data/light-cones/<light-cone-path>.json`. Build `light-cones.json` files
  should list light cone IDs, superimpositions, and notes only.
- Relic set rarity and set effects live in `src/data/relics/relic_sets.json`.
  Build `relic-sets.json` files should list relic set IDs, rankings, and notes
  only.
- Notes are translated directly inside the JSONs.
- Notes, when present, must include `en`; other languages are optional.
- Requested language falls back to `en`.
- Notes support Markdown (e.g., adding `**` around a word to make it bold),
  inline translation tokens, and rotation notation popovers.
- Item notes automatically add a `ⓘ` marker next to the item and create a
  matching entry in the relevant notes section.
- Top-level section notes do not add a `ⓘ` marker because they are not attached
  to one specific item.

## Recently Updated Home Filter

The home page `Recently updated` filter is generated automatically from content
data. The site reads `src/content/site/changelog.json`, uses the first two items
in `groups` as the recent changelog versions, then compares those versions with
each character metadata file:

```txt
src/content/<type>/<rarity>/<character>/metadata.json
```

A character appears in the filter when its `last_updated` value matches either
of the two latest changelog versions.

If no character matches either recent version, the filter is not shown.

## Item-Level, Section-Level, and Build-Wide Notes

Use an item-level `note` when the explanation belongs to one specific light cone,
relic, stat, recommended stat, or trace:

```json
{
  "name": "before-the-tutorial-mission-starts",
  "note": {
    "en": "Useful when the wearer needs extra Energy."
  }
}
```

This automatically:

- adds a clickable `ⓘ` marker next to the item in the build card
- creates the matching entry under the correct notes heading and links to it

Use top-level `"notes": []` inside a build file (e.g., `light-cones.json`)
when the explanation applies to the whole section (no `ⓘ` marker). Use
`"notes": []` in `build-notes.json` for notes that apply to the entire build.

Templates:

```json
"note": {
  "en": "Explanation here."
}
```

```json
"notes": [
  {
    "en": "General section explanation here."
  }
]
```

## Quick Start & Adding an Alternate Build

### Single Build

Assuming the character already exists:

1. Create `src/content/<type>/<rarity>/<character>/<build-slug>/`.
2. Add `build-notes.json`, `light-cones.json`, `relic-sets.json`,
   `relic-mainstats.json`, `relic-substats.json`, `recommended-stats.json`, and
   `traces.json`.
3. Give the build a visible name in `build-notes.json` (and `"best": true` if
   it is the primary build).
4. Fill in recommendations.
5. Run `npm run validate` and `npm run build` (see
   [local-setup-and-testing.md](./local-setup-and-testing.md)).

### Alternate Build

1. Go to `src/content/<type>/<rarity>/<character>/`.
2. Create another child folder (e.g., `break-dps/`).
3. Add its build JSON files (or omit identical files to inherit from the parent
   character folder).
4. Give it a visible name in `<alternate-build>/build-notes.json`.
5. Keep `"best": true` only on the primary build that should open by default.
6. Run `npm run validate` and `npm run build`.

## Complete Build Examples

### Single-Build Layout

```text
src/content/quantum/5/example-character/
├── metadata.json
└── support/
    ├── build-notes.json
    ├── light-cones.json
    ├── relic-sets.json
    ├── relic-mainstats.json
    ├── relic-substats.json
    ├── recommended-stats.json
    └── traces.json
```

### Alternate-Build Layout (with Shared Defaults)

Suppose both builds share `relic-mainstats.json` and `traces.json` but differ in
everything else:

```text
src/content/quantum/5/example-character/
├── metadata.json
├── relic-mainstats.json
├── traces.json
├── support/
│   ├── build-notes.json
│   ├── light-cones.json
│   ├── relic-sets.json
│   ├── relic-substats.json
│   └── recommended-stats.json
└── break-dps/
    ├── build-notes.json
    ├── light-cones.json
    ├── relic-sets.json
    ├── relic-substats.json
    └── recommended-stats.json
```

## Common Mistakes

- **Wrong folder level:** Placing a file in the character folder instead of a
  build folder makes it a shared default.
- **Wrong file names:** Use `build-notes.json`, `light-cones.json`,
  `relic-sets.json`, `relic-mainstats.json`, `relic-substats.json`,
  `recommended-stats.json`, and `traces.json`.
- **Display names instead of IDs:** Use `"sprightly-vonwacq"`, not
  `"Sprightly Vonwacq"`.
- **Forgetting the English note fallback:** Always include `"en"` in localized
  note objects.
- **Multiple best builds:** Normally only one build should set `"best": true`.
- **Empty recommended stat entry:** Include `baseline`, `recommended`, or both.
- **Long explanations inside stat values:** Put explanations in `note` or build
  notes instead.
- **Invalid JSON:** Missing commas break validation, builds, and scripts.
- **Duplicating shared build data unnecessarily:** Move identical files shared
  across builds to the parent character folder.

## Visual Checks & Final Checklist

After running `npm run dev` (see
[local-setup-and-testing.md](./local-setup-and-testing.md)), visually check:

- build selector shows the correct build names, intended build opens by default,
  and only the intended build has the best-build treatment
- Light Cone ranks and Superimpositions display correctly
- Relic rankings, 2-Pc combinations, and Planar Ornaments render correctly
- Main Stat, substat, and Trace orders are correct
- Recommended Stats show the intended baseline/recommended values
- `ⓘ` markers appear on items with notes and jump to the intended Notes entry
- section notes appear in the intended section
- mobile layout is readable

Checklist before pushing:

- [ ] Character folder is under the correct type and rarity.
- [ ] `metadata.json` has the correct `path` and current `last_updated`.
- [ ] Build folders use stable lowercase slugs with visible names in
      `build-notes.json`.
- [ ] Exactly one primary build uses `"best": true`.
- [ ] Shared files are at character level only when truly shared; overrides sit
      in build folders.
- [ ] All IDs exist (Light Cones, Relic sets, stats, traces).
- [ ] Item notes use `note`, section notes use `notes`, and all notes include
      `en`.
- [ ] JSON syntax is valid.
- [ ] `npm run validate` passes.
- [ ] `npm run dev` looks correct locally (including switching alternate builds).
- [ ] `npm run build` passes (runs duplicate-JSON-key check, content validation,
      and Astro production build).

## What To Edit

- Use [metadata.md](./metadata.md) for character `path`, `last_updated`, and
  `version_released`.
- Use [build-notes.md](./build-notes.md) for the build title, best-build badge,
  build-wide notes, and calculation credits.
- Use [light-cones.md](./light-cones.md) for ranked and conditional light cones.
- Use [relic-sets.md](./relic-sets.md) for relic set rankings, planar
  ornaments, and conditional relic sets.
- Use [relic-mainstats.md](./relic-mainstats.md) for body, feet, planar sphere,
  and link rope Main Stats.
- Use [relic-substats.md](./relic-substats.md) for substat priority.
- Use [recommended-stats.md](./recommended-stats.md) for final character stat
  targets (baseline and recommended).
- Use [traces.md](./traces.md) for trace priority.
- Copy from [json-base](./json-base) for pre-made starter structures.

## Data and i18n Files

Shared gameplay data lives in [`src/data`](../src/data). Use it for reusable
weapon data and relic set effects. Do not put build rankings or build notes
there.

### i18n Dictionary Files

Each language folder must contain these translation dictionaries:

```txt
src/i18n/<lang>/abilities.json
src/i18n/<lang>/characters.json
src/i18n/<lang>/light-cones.json
src/i18n/<lang>/relic-sets.json
src/i18n/<lang>/paths.json
src/i18n/<lang>/types.json
src/i18n/<lang>/notes.json
src/i18n/<lang>/stats.json
src/i18n/<lang>/ui.json
```

Use `stats.json` for stat labels and stat-like pseudo-set labels, such as `err`,
`atk%`, and `ehr`.

Use `types.json` for types, such as `fire`, `ice`, and `lightning`.

Use `abilities.json` for ability labels and `notes.json` for reusable note
labels referenced by inline translation tokens.

## Inline Translation Tokens

For the full token rules and examples, read
[Inline Translation Tokens](../src/i18n/README.md#inline-translation-tokens).

Editorial text can reference i18n IDs:

```txt
[[light-cone:before-the-tutorial-mission-starts]]
[[set:eagle-of-twilight-line]]
[[character:silver-wolf]]
[[stat:cd]]
[[ability:skill]]
[[type:fire]]
[[err]]
```

Typed tokens search a specific category. Untyped tokens search known categories.

The text inside the marker is what readers see. The popover text is translated
from the selected site language when available and falls back to English.

## File Guides

- [metadata.md](./metadata.md)
- [build-notes.md](./build-notes.md)
- [light-cones.md](./light-cones.md)
- [relic-sets.md](./relic-sets.md)
- [relic-mainstats.md](./relic-mainstats.md)
- [relic-substats.md](./relic-substats.md)
- [recommended-stats.md](./recommended-stats.md)
- [traces.md](./traces.md)
