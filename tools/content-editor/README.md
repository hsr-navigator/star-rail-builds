# Visual site editor

The local preview is the editing workspace. Edit buttons on the page open a
floating drawer containing the fields for that section. This version has one
interface; the previous separate form-editor screen and appearance selector
are no longer provided.

## Run and update

Install the files described in LOCAL-EDITOR-SETUP.md. The three included src
files provide section markers, custom-section placement, and translations.
Existing kit JSON and builds are not changed by installing the editor.

Run npm ci for the website dependencies, then open start-editor.cmd on Windows
or run node tools/content-editor/server.mjs --open. The editor binds to
127.0.0.1:4310. Node.js 22.12+ is required. Leave its terminal open; Ctrl+C stops
it and removes its temporary preview copy. You can set --port 4311 or target
another checkout with --repo "C:/Projects/star-rail-builds".

## Editing on the preview

Choose a character, Light Cone, or relic from the sidebar. Its preview opens
automatically. Hover a major kit section, ability, or effect to reveal its Edit
control. Build recommendation cards and notes also have Edit controls. Light
Cone and relic catalog entries open their own data fields.

The drawer shows only the selected fields. It edits the base kit in English;
Documents & translations lets you select a translated kit or display-name
entry. Missing translated fields retain the site's normal base-kit fallback.
Page settings opens metadata; Hidden sections opens the visibility picker.
Close the drawer to interact with the full preview again.

Changing fields updates the draft preview after you pause typing. Refresh as I
edit can be disabled for manual refresh. Trace sliders work normally and keep
their level during same-entry, same-language refreshes. The language and viewport
controls show translated desktop/tablet/phone layouts at their actual viewport
size, scaled to fit the workspace.

If a build uses shared defaults, its Edit control opens that shared document
when no build-specific override exists. The drawer identifies the document.
Use Add build document to create an override intentionally rather than silently
replacing inherited recommendations.

If you follow a site link to another page inside the preview, inline editing
stops until you refresh back to the selected entry. This prevents controls on
another character's page from changing the selected character's draft.

## Adding and placing sections

Add section appears after major kit groups, rather than after each individual
stat, trace, or Eidolon. Its dialog asks for a heading, stable ID, and location.
The initial location is the boundary you clicked. After creation, the drawer
opens with the new section's entries and its Display after control.

Supported locations are after Level 80 Stats, Abilities, Global Passives,
Ascension Traces, the Affinitive Eidolon, and regular Eidolons. Buttons are shown
at groups that exist in the preview, including positions occupied by existing
custom sections. You can choose any supported location in the dialog or drawer.

Placement is saved in the kit and used by the published site. For example:

    "custom_sections": {
        "special-mechanic": {
            "title": "Special Mechanic",
            "after": "abilities",
            "entries": {
                "first-effect": {
                    "name": "Effect name",
                    "tag": "Support",
                    "description": "Effect description."
                }
            }
        }
    }

The after values are level_80_stats, abilities, global_passives, major_traces,
affinitive_eidolon, and eidolons. Older sections without after retain their
previous position after Global Passives. Sections sharing a position follow
their JSON order. A hidden or absent native group does not hide custom sections
positioned after it; their placement remains in that slot.

Add entries through Add optional field / entry inside Entries, using Auto and
a unique ID. Custom entries support name, optional tag, and description. They
are text/effect sections, not arbitrary HTML blocks or new slider types. These
insertion locations are within Character Info; build recommendation cards have
editing controls but do not accept arbitrary inserted sections.

Translations use the same custom_sections and entry IDs in
src/i18n/<language>/character-kits/<unit-id>.json. Translate title, name, tag,
and description as needed; position stays in the base kit. Untranslated text
falls back to the base kit. Add optional field / entry and JSON view remain
available in the document drawer for these structures and other advanced fields.

## Hiding and restoring content

Hide on a kit section adds its path to hidden_kit_sections in the base kit.
Hidden sections lets you search and uncheck it to restore it. The picker also
supports individual abilities, effects, major traces, Eidolons, and custom
entries. A hidden parent hides its JSON descendants. These settings apply
across all languages, and hidden content remains editable through the drawer.

For example:

    "hidden_kit_sections": [
        "abilities.skill",
        "aha_buffs",
        "custom_sections.special-mechanic.entries.first-effect"
    ]

These visibility settings and custom-section positions require the included
site-support files. The preview follows the same rendering rules as the site.

## Entries and advanced fields

Add character creates a kit, metadata, and English name; new characters start
hidden. Add build creates build notes, while Add build document explicitly
creates recommendations. Names, languages, recommendations, and nested kit
fields remain accessible through Documents & translations and its selector.
Unknown JSON fields are preserved unless removed.

JSON view opens the selected document as raw JSON. Apply JSON to draft checks
its syntax and updates the preview; it does not save files. Import JSON applies
to that same selected document. Use Description for fixed text and Description
template with matching Scaling values for trace levels. Artwork stays in the
site's existing asset folders; the editor does not download it.

## Saving and publishing

Review changes validates a disposable content snapshot and shows before/after
JSON. Save to local files checks for external edits and writes exact backups
under .local-editor/backups/<timestamp>/. Keep .local-editor/ in .gitignore.
Conflicts require reloading; write failures attempt rollback and report errors.

Drafts are held in browser memory and are lost when you close it. The original
checkout stays untouched until you save. After saving, review git diff, run
npm run build, then commit and push normally. The editor never publishes.

The preview runs in a temporary copy, including drafts. Hidden/WIP characters
are made routable only in that copy, and external analytics are blocked there.
Restart the editor after changing site code or configuration elsewhere.

The overlay controls are injected locally by the editor. They are not included
in the deployed website; the public src changes only render content, apply its
visibility/position settings, and provide inert section markers.

## Verification

Run node --test tools/content-editor/tests/*.test.mjs for server tests covering
scoped saves, backups, conflicts, validation, new entries, custom-section
placement, request/path protections, and the visual-editor module. Use
npm run build for normal website validation before publishing.
