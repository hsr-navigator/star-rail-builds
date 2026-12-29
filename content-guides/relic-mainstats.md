# relic-mainstats.json

`relic-mainstats.json` defines Main Stat priorities for body, feet, planar
sphere, and link rope.

```txt
src/content/<type>/<rarity>/<character>/<build>/relic-mainstats.json
```

## Expected Shape

```json
{
  "main_stats": {
    "body": [
      "cr",
      {
        "name": "cd",
        "note": {
          "en": "Use when you can reach 100% [[stat:cr]] without a [[stat:cd]] body."
        }
      }
    ],
    "feet": [
      "spd"
    ],
    "planar_sphere": [
      "quantum-dmg"
    ],
    "link_rope": [
      "atk%"
    ]
  },
  "notes": [
    {
      "en": "Main stat rankings assume the listed [[stat:cr]] target is met."
    }
  ]
}
```

## Fields

- `main_stats`: Object containing exactly these HSR relic slots:
  - `body`
  - `feet`
  - `planar_sphere`
  - `link_rope`
- Each slot is an ordered array of stat items listed in recommendation order
  (for example, `"planar_sphere": ["hp%", "def%"]` means HP% is preferred over
  DEF%).
- A stat item can be either:
  - A string stat ID, such as `"cd"` or `"atk%"`.
  - An object with `name` and optional `note`.
- `name`: Main stat ID or display string.
- `note`: Optional localized editorial note. Use this only on object stat
  items.
- `notes`: Optional top-level section notes shown under the relevant notes
  section (without attaching `ⓘ` to one specific item).

## Common Stat IDs

Check `src/i18n/en/stats.json` for the actual supported IDs. Common examples
include:

```text
hp%
atk%
def%
spd
cr
cd
ehr
effect-res
break-effect
break
outgoing-healing
err
physical-dmg
fire-dmg
ice-dmg
lightning-dmg
wind-dmg
quantum-dmg
imaginary-dmg
```

## Notes

- Stat IDs such as `atk%`, `err`, `cr`, and `cd` are translated through
  `src/i18n/<lang>/stats.json`.
- Custom display strings such as `merrymaking` can be used when no i18n ID
  exists.
- Adding `note` to an object stat automatically adds a `ⓘ` marker next to that
  stat in the Main Stat list.
- You can mix object and string entries in the same slot array:
  ```json
  "planar_sphere": [
    {
      "name": "hp%",
      "note": {
        "en": "Usually preferred when additional survivability is needed."
      }
    },
    "def%"
  ]
  ```
- Notes support Markdown and inline translation tokens.

### Translated Note Example

```json
{
  "name": "cr",
  "note": {
    "en": "Use when needed to reach 100% [[stat:cr]].",
    "fr": "This is the same note in french source: trust me bro."
  }
}
```

## Common Mistakes

- **Wrong Relic slot:** Use HSR slots (`body`, `feet`, `planar_sphere`,
  `link_rope`). Do not use old Genshin slots such as `sands`, `goblet`, or
  `circlet`.
- **Display names instead of IDs:** Use stat IDs rather than full display
  names whenever an ID exists.

## Copy-Paste Template

```json
{
  "main_stats": {
    "body": [
      "cr"
    ],
    "feet": [
      "spd"
    ],
    "planar_sphere": [
      "type-dmg"
    ],
    "link_rope": [
      "atk%"
    ]
  }
}
```

Replace `type-dmg` with the actual supported type DMG ID (for example,
`quantum-dmg`, `imaginary-dmg`, or `fire-dmg`).
