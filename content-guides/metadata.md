# metadata.json

`metadata.json` describes character-level display metadata. It lives in the
character folder, not inside a build folder.

The site also uses this file to build the character cards on the home page,
including the data used by homepage filters.

```txt
src/content/<type>/<rarity>/<character>/metadata.json
```

## Expected Shape

```json
{
  "path": "nihility",
  "last_updated": "4.0",
  "version_released": "3.3"
}
```

## Fields

- `path`: Character path used for home page character data, filtering, and
  shared light cone rarity lookup. This must match one of the files in
  `src/data/light-cones`. Common values include:
  - `abundance`
  - `destruction`
  - `elation`
  - `erudition`
  - `harmony`
  - `hunt`
  - `nihility`
  - `preservation`
  - `remembrance`
- `last_updated`: Honkai: Star Rail version string shown in the page header and
  used by the home page `Recently updated` filter. Also used to block access to a character's guide if its value is `"WIP"`.
- `version_released`: Character release version from the official HoYoWiki, used
  by the home page `Release date - Newest` sort.

## Recently Updated Filter

The home page `Recently updated` filter is generated automatically from content
data. It reads `src/content/site/changelog.json`, uses the first two items in
`groups` as the recent changelog versions, then compares those versions with
each character metadata file:

```txt
src/content/<type>/<rarity>/<character>/metadata.json
```

When a character should appear under the `Recently updated` filter, set
`last_updated` to either version:

```json
{
  "last_updated": "4.4"
}
```

The comparison trims extra spaces and normalizes spacing around `/`. For
clarity, still copy the version exactly as it appears in the changelog. If the
value does not match either recent changelog version, the character remains
visible in the normal roster but will not appear when the `Recently updated`
filter is checked.

If no character matches either recent version, the filter is not shown.
