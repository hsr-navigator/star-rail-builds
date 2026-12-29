# Gameplay Data

This folder contains shared gameplay data used by the website.

Unlike `src/content`, this folder is not where character build recommendations
are written. It is where reusable item data lives: Light Cone stats, Light Cone passives,
and Relic set effects.

The site combines this data with `src/i18n` dictionaries and the build JSONs in
`src/content` to display localized names, popovers, and build sections.

## Folder Layout

```txt
src/data/
|-- characters/
|   |-- <character-name-1>.json
|   |-- <character-name-2>.json
|   |-- <character-name-3>.json
|   |-- ...
|-- light-cones/
|   |-- abundance.json
|   |-- destruction.json
|   |-- elation.json
|   |-- erudition.json
|   |-- harmony.json
|   |-- hunt.json
|   |-- nihility.json
|   |-- preservation.json
|   |-- remembrance.json
|-- relics/
|   |-- relic_groups.json
|   |-- relic_sets.json
|-- translation-aliases.json
```

Matching static item images live separately under:

```txt
src/assets/item-assets/relics/<relic-set-id>.png
src/assets/item-assets/light-cones/<light-cone-path>/<light-cone-id>.png
```

## How It Connects To Content

Build files usually store IDs, not full display data.

Example in a build file:

```json
{
  "name": "incessant-rain"
}
```

The site then uses:

- `src/content/.../light-cones.json` to know which weapon is recommended.
- `src/i18n/<lang>/light-cones.json` to display the localized light cone name.
- `src/data/weapons/<light-cone-path>.json` to display light cone rarity, stats, and
  passive information in the weapon popover.
- `src/assets/item-assets/light-cones/<light-cone-path>/<light-cone-id>.png` to display its
  image.

Relic sets work the same way:

- `src/content/.../relic-sets.json` stores relic set IDs.
- `src/i18n/<lang>/relic-sets.json` displays localized relic set names.
- `src/data/relics/relic_sets.json` displays rarity and set effects in
  the relic popover.
- `src/assets/item-assets/relics/<relic-set-id>.webp` displays its image.

## Light Cone Data

Light Cone data is split by path.

Each Light Cone entry uses the same ID as the matching i18n entry:

```txt
src/i18n/<lang>/light-cones.json
src/data/light-cones/<light-cone-path>.json
```

A Light Cone entry can include:

- `rarity`: Light Cone rarity.
- `passive`: localized effect text.
- `level_1`: base stats at level 1.
- `level_max`: base stats at max level.
- `s1` to `s5`: superimposition values inserted into the passive text.

Effect text can use `{{value}}` placeholders. The popover replaces these with
the correct superimposition values.

## Character Data

Character data lives in:

```txt
src/data/characters/<character-name>.json
```

Each character entry uses the same ID as the matching i18n entry:

```txt
src/i18n/<lang>/characters.json
src/data/characters/<character-name>.json
```

A character entry can include:

- `name`: character's name.
- `rarity`: character's rarity.
- `type`: character's type.
- `path`: character's path.
- `level_80_stats`: character's hp, atk, def, and spd stats at level 80.
- `abilities`: character's abilities (`basic`, `skill`, `ultimate`, `talent`,
  `technique`). Alternate versions of an ability go inside that parent
  ability's `variants` array (e.g., `abilities.skill.variants`), such as
  Himeko Nova's Assist Skill "Trailblaze, By Your Side" or Phainon's Enhanced
  Skill "Foundation: Stardeath Verdict".
- `major_traces`: character's major trace names and descriptions.
- `stat_bonuses`: what stats characters gain from their minor traces.
- `eidolons`: character's eidolon names and descriptions.
- `global_passives`: character's global passive.
- `memosprite`: character's Memosprite-specific abilities that are
  independently leveled.
- `elation`: character's Elation-specific abilities that are independently
  leveled.

### Standard Abilities (`abilities`)

Standard ability keys inside `abilities` are `basic`, `skill`, `ultimate`,
`talent`, and `technique`.

Common fields on a scaling ability:

- `type`: Display type label (e.g., `"Basic ATK"`, `"Skill"`, `"Ultimate"`,
  `"Talent"`).
- `name`: Ability name.
- `tag`: Targeting/role tag (e.g., `"Single Target"`, `"Blast"`, `"AoE"`,
  `"Impair"`).
- `energy_gain`: Energy regenerated when used (optional).
- `energy_cost`: Energy cost, used on `ultimate` (optional).
- `break` / `break_*`: Toughness damage fields (see
  [Toughness Damage (`break`) Fields](#toughness-damage-break-fields)).
- `min_level`, `max_level`, `default_level`: Trace level slider bounds.
- `description_template`: Effect text using `{{placeholder}}` names that match
  keys in `scaling`.
- `scaling`: Object mapping each placeholder name to an array with one value per
  supported level.
- `variants`: Optional array of alternate versions that share this ability's
  Trace level slider (see
  [Alternate / Enhanced Abilities (`variants`)](#alternate--enhanced-abilities-variants)).

Non-scaling abilities (such as `technique`) use `description` instead of
`description_template` and `scaling`, and omit `min_level`, `max_level`, and
`default_level`.

Minimal example:

```json
"abilities": {
  "basic": {
    "type": "Basic ATK",
    "name": "System Warning",
    "tag": "Single Target",
    "energy_gain": 20,
    "break": 10,
    "min_level": 1,
    "max_level": 7,
    "default_level": 6,
    "description_template": "Deals Quantum DMG equal to {{damage}}% of ATK to one enemy.",
    "scaling": {
      "damage": [50, 60, 70, 80, 90, 100, 110]
    }
  },
  "technique": {
    "type": "Technique",
    "name": "Force Quit Program",
    "break": 20,
    "description": "Immediately attacks the enemy and enters combat."
  }
}
```

### Alternate / Enhanced Abilities (`variants`)

Use this structure for Enhanced Skills, Enhanced Basic ATKs, Joint Attacks,
transformation abilities, alternate Talent effects, or any other alternate
version of a character ability.

> **Core rule:** Alternate abilities go inside the parent ability's `variants`
> array. They share the parent ability's Trace level slider and do not need
> their own `min_level`, `max_level`, or `default_level`.

#### Basic Structure

Add a `variants` array inside the parent ability (for example, an Enhanced
Skill belongs inside `skill`):

```json
"skill": {
  "type": "Skill",
  "name": "Normal Skill",
  "tag": "Single Target",

  "min_level": 1,
  "max_level": 12,
  "default_level": 10,

  "description_template": "Deals {{damage}}% ATK as DMG.",

  "scaling": {
    "damage": [
      100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210
    ]
  },

  "variants": [
    {
      "type": "Skill (Enhanced)",
      "name": "Enhanced Skill Name",
      "tag": "Bounce",

      "description_template": "Deals {{damage}}% ATK as enhanced DMG.",

      "scaling": {
        "damage": [
          50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105
        ]
      }
    }
  ]
}
```

#### Important Rules

- Do **not** create separate top-level keys such as `skill_enhanced` or
  `talent_joint`. They will not be displayed.
- Variants inherit the parent Trace levels, so omit `min_level`, `max_level`,
  and `default_level` from the variant.
- A variant can have its own `type`, `name`, `tag`, `energy_gain`,
  `energy_cost`, `break`, description, and scaling.
- Each scaling array should contain one value for every level supported by the
  parent Trace.
- Moving the parent Trace slider updates the normal ability and all of its
  variants together:
  ```text
  Skill Lv. 10
  ├─ Normal Skill uses level 10 scaling
  └─ Enhanced Skill uses level 10 scaling
  ```

#### Multiple Alternate Abilities

A single parent ability can contain more than one variant:

```json
"variants": [
  {
    "type": "Skill (Enhanced)",
    "name": "Enhanced Skill A",
    "description_template": "Deals {{damage}}% DMG.",
    "scaling": {
      "damage": [100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210]
    }
  },
  {
    "type": "Skill (Enhanced)",
    "name": "Enhanced Skill B",
    "description_template": "Deals {{damage}}% DMG.",
    "scaling": {
      "damage": [80, 88, 96, 104, 112, 120, 128, 136, 144, 152, 160, 168]
    }
  }
]
```

#### Where Variants Can Be Used

Variants can be added under any supported parent ability:

```json
"basic": { "variants": [] }
"skill": { "variants": [] }
"talent": { "variants": [] }
"ultimate": { "variants": [] }
```

Common `type` labels include:

- `Enhanced Skill`
- `Enhanced Basic ATK`
- `Joint Talent`
- `Alternate Skill`
- `Transformation Skill`

#### Example: Joint Talent

A Joint Attack tied to a character's Talent should be placed inside the Talent's
`variants` array:

```json
"talent": {
  "type": "Talent",
  "name": "Normal Talent",
  "min_level": 1,
  "max_level": 12,
  "default_level": 10,
  "description_template": "Normal Talent description with {{value}}% scaling.",
  "scaling": {
    "value": [10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22]
  },
  "variants": [
    {
      "type": "Joint Talent",
      "name": "Joint Attack Name",
      "tag": "AoE",
      "description_template": "Deals {{damage}}% DMG.",
      "scaling": {
        "damage": [150, 165, 180, 195, 210, 225, 243.75, 262.5, 281.25, 300, 315, 330]
      }
    }
  ]
}
```

#### When Not to Use `variants`

Use `variants` when the alternate ability is another form of an existing Trace
and should use the same Trace level slider.

Do **not** use `variants` if the ability:

- has its own independent Trace level,
- has its own separate leveling range,
- should have its own independent slider,
- or is not logically tied to an existing parent ability.

In those cases, it should remain a separate top-level ability and the frontend
may need to be updated to support it.

### Toughness Damage (`break`) Fields

Use the `break` fields in character ability JSON to describe how much Toughness
damage an ability deals. The field you use depends on the attack pattern.

#### Single Target or One Shared Value

```json
"break": 10
```

Use `break` when the ability has one Toughness damage value, such as:

- Single Target attacks
- Bounce hits where each hit uses the same Toughness value
- Other attacks that do not need separate target values

#### Blast Attacks

Use separate values for the main and adjacent targets when they take different
Toughness damage:

```json
"break_main": 20,
"break_adjacent": 10
```

#### AoE Attacks

Use `break_aoe` when the ability deals the same Toughness damage to all enemies:

```json
"break_aoe": 10
```

#### Bounce Attacks

- `break_first_hit`: Toughness damage dealt by the first hit of a Bounce attack.
  ```json
  "break_first_hit": 10
  ```
- `break_bounce`: Toughness damage dealt by each individual/successive hit of a
  Bounce attack.
  ```json
  "break_bounce": 5
  ```
- `break_total`: Total toughness damage dealt by a Bounce/combined attack.
  ```json
  "break_total": 30
  ```

#### Quick Reference

```text
break
→ one Toughness value / Single Target / Bounce per hit

break_main
→ primary target of a Blast attack

break_adjacent
→ adjacent targets of a Blast attack

break_aoe
→ all enemies in an AoE attack

break_first_hit
→ first hit of a bounce attack

break_bounce
→ each successive hit of a bounce attack

break_total
→ total break damage dealt by a combined attack
```

#### Example

```json
"skill": {
  "type": "Skill",
  "name": "Example Blast Skill",
  "tag": "Blast",
  "break_main": 20,
  "break_adjacent": 10,
  "description_template": "Deals {{main_damage}}% DMG to one enemy and {{adjacent_damage}}% DMG to adjacent enemies.",
  "scaling": {
    "main_damage": [100, 110, 120],
    "adjacent_damage": [50, 55, 60]
  }
}
```

### Remembrance Memosprites (`memosprite`)

Use the `memosprite` section for Remembrance characters with independently
leveled Memosprite Skills and Talents. Memosprite abilities are separate from
the character's normal `abilities` section.

```json
"memosprite": {
  "name": "Netherwing",
  "initial_spd": 165,
  "hp_source": "100% of max resource",
  "skills": {
    "memosprite_skill": {
      "type": "Memosprite Skill",
      "name": "Memosprite Skill Name",
      "tag": "AoE",
      "break_aoe": 10,
      "min_level": 1,
      "max_level": 7,
      "default_level": 6,
      "description_template": "Deals {{damage}}% DMG to all enemies.",
      "scaling": {
        "damage": [20.0, 24.0, 28.0, 32.0, 36.0, 40.0, 44.0]
      }
    },
    "memosprite_talent": {
      "type": "Memosprite Talent",
      "name": "Memosprite Talent Name",
      "tag": "Support",
      "description": "Memosprite Talent Description."
    }
  }
}
```

#### Rules

- Put all Memosprite abilities under `memosprite.skills`.
- Use `type: "Memosprite Skill"` or `type: "Memosprite Talent"` as appropriate.
- Independently leveled Memosprite abilities keep their own `min_level`,
  `max_level`, and `default_level`.
- Each scalable Memosprite ability receives its own Trace level slider.
- Non-scaling Memosprite abilities can use a normal `description` instead of
  `description_template` and `scaling`.

> Do not use `variants` for independently leveled Memosprite abilities.
> `variants` are only for alternate forms that share another ability's Trace
> level.

### Elation Abilities (`elation`)

Use the `elation` section for Elation-specific abilities that have their own
independent Trace levels. These abilities are **not** `variants`, because they
do not share the level slider of a normal Skill, Talent, or other ability.

```json
"elation": {
  "skills": {
    "skill": {
      "type": "Elation Skill",
      "name": "Elation Skill Name",
      "tag": "Bounce",
      "min_level": 1,
      "max_level": 12,
      "default_level": 10,
      "description_template": "Deals {{damage}}% Elation DMG.",
      "scaling": {
        "damage": [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105]
      }
    }
  }
}
```

#### Rules

- Put independently leveled Elation abilities under `elation.skills`.
- Keep `min_level`, `max_level`, and `default_level` on each Elation ability.
- Each Elation ability receives its own Trace level slider.
- Multiple Elation abilities can be added by giving each one a unique key:
  ```json
  "elation": {
    "skills": {
      "skill": { ... },
      "skill-2": { ... }
    }
  }
  ```

> Use `variants` instead only when an alternate ability shares the Trace level
> of a normal parent ability.

### Global Passives (`global_passives`)

Some characters have a Global Passive / Exclusive Effect that is separate from
their normal abilities, Major Traces, Memosprite abilities, or Elation
abilities. Store them in a top-level `global_passives` object in the character
JSON, alongside `abilities`, `memosprite`, `elation`, and `major_traces`.

Use a kebab-case ID for each passive:

```json
"global_passives": {
  "mcawolfee-999": {
    "name": "McAwolfee 999",
    "tag": "Support",
    "description": "After obtaining Silver Wolf LV.999 or when Silver Wolf LV.999 is present in the current team, gains the following effect..."
  }
}
```

Placement example:

```json
{
  "abilities": { ... },
  "elation": { ... },
  "global_passives": {
    "passive-id": {
      "name": "Passive Name",
      "tag": "Support",
      "description": "Passive description."
    }
  },
  "major_traces": { ... }
}
```

For a Remembrance character, it can similarly appear alongside `memosprite`:

```json
{
  "abilities": { ... },
  "memosprite": { ... },
  "global_passives": { ... },
  "major_traces": { ... }
}
```

#### Rules

- Do not place Global Passives inside `abilities`, `elation.skills`, or
  `memosprite.skills`.
- Global Passives do not have Trace level sliders.
- Use `description` for normal non-scaling passive text.
- Tags are optional, but `"Support"` is appropriate for most current Global
  Passives.
- Passive IDs should use kebab-case.
- Current examples include Castorice and Silver Wolf LV.999.

## Relic Set Data

Relic set data lives in:

```txt
src/data/relics/relic_sets.json
```

Each relic set entry uses the same ID as the matching i18n entry:

```txt
src/i18n/<lang>/relic-sets.json
src/data/relics/relic_sets.json
```

A relic set entry can include:

- `rarity`: highest rarity for the set.
- `2p`: localized 2-piece effect.
- `4p`: localized 4-piece effect.

## Item Images

Download matching WebPs from HoYoWiki with:

```sh
npm run download:character-assets -- <character-id>
npm run download:light-cone-assets -- <light-cone-id>
npm run download:relic-assets -- <relic-id>
```

Both commands also accept `--all`, `--file <path>`, `--force`, and `--dry-run`.
The downloaded files are written to the matching `src/assets/item-assets` folder.

## Localization Rules

Gameplay data can contain localized effect text directly, such as light cone
passives or relic set effects.

Names do not live here. Names live in `src/i18n/<lang>/*.json`.

When adding localized effect text:

- Always add `en` first.
- Other languages are optional.
- The site falls back to English when the selected language is missing.
- Keep IDs stable and do not translate them.

## When To Edit This Folder

Edit this folder when you need to add or fix reusable gameplay data, such as:

- a missing light cone effect;
- an incorrect light cone stat;
- a missing relic set effect;
- an incorrect relic set rarity;
- a new character, light cone, or relic set used by build content.

Use the item image commands above when that ID also needs a local image.

Do not edit this folder for build rankings, character notes, or translation-only
name changes. Use these folders instead:

- `src/content` for build recommendations and notes.
- `src/i18n` for translated names and UI labels.

## Important Rules

- Keep JSON valid: double quotes, commas between entries, and no trailing comma
  after the last entry.
- Use the same ID in `src/data`, `src/i18n`, and `src/content`.
- Do not translate IDs.
- Add English fallback text for any localized effect.
- Keep light cone data in the correct light-cone-path file.
- Do not duplicate build-specific notes here. Put those in the relevant build
  JSON under `src/content`.
