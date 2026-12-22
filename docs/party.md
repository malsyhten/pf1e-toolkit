# Party HUD and character sheets

The toolkit reads your players' characters from Hero Lab exports in a folder you choose and keeps them up to date as you re-export. Two code blocks show them:

- `pf1e-party`: a compact card per character (HP bar, AC, initiative, saves, Perception).
- `pf1e-sheet`: one character's full sheet.

The same characters appear in the [encounter tracker](encounters.md).

## Setting up the watched folder

1. In Hero Lab, export each character as a **plain-text statblock** (`.txt`). Both the compact and the spaced output styles work.
2. Save or copy the files into a folder inside your vault, for example `HeroLab/` or `Campaigns/Tuesday/Party/`.
3. In **Settings → PF1e Toolkit → HeroLab export folder**, enter that folder's path relative to the vault root. The default is `HeroLab`.

Sub-folders are included. Only `.txt` files are read.

The folder is watched: when you add, re-export, rename or delete a file, every open HUD, sheet and encounter updates. You don't need to reload anything.

If an export can't be read, **Settings → PF1e Toolkit** lists the file and the reason under "Files that failed to parse".

### Companions and familiars

When a Hero Lab export contains a second creature after the character (an animal companion, familiar or eidolon), it's attached to that character as a companion. Companions show in the HUD and on sheets. They are not added to encounters.

## `pf1e-party`

````markdown
```pf1e-party
characters: [Aldric, Brynn, Corvo]
showCompanions: true
```
````

| Option | Default | Meaning |
| --- | --- | --- |
| `characters` | everyone | Comma-separated names, with or without `[ ]`. A character is shown when its name *contains* any entry, ignoring case, so `Brynn` also matches "Brynn Ashvale". |
| `showCompanions` | `true` | Set to `false` to hide companions. |

An empty block shows the whole party. Lines starting with `#` are ignored.

Each card shows the character's name and race/class line, an editable HP bar, AC / touch / flat-footed, initiative, Fort / Ref / Will and Perception. The bar turns amber at half HP and red at a quarter.

## `pf1e-sheet`

````markdown
```pf1e-sheet
character: Brynn
showCompanions: false
```
````

| Option | Default | Meaning |
| --- | --- | --- |
| `character` | (required) | The first character whose name contains this text, ignoring case. |
| `showCompanions` | `true` | Also show the character's companions' sheets underneath. |

The sheet has Defense, Offense, Statistics and Special abilities sections. Spells, gear, special attacks and other lines the toolkit doesn't break down are shown as text in the section they came from.

## Current HP

Hero Lab exports rarely track damage taken, so the toolkit keeps its own **current HP** for each character:

- Type a new number into the HP field on a HUD card, a sheet, or an encounter row, then press Enter or click away.
- The value is saved in the plugin's settings data, not in the note or the export.
- It's shared everywhere: change it in an encounter and the HUD in another note shows the same number.
- Re-exporting from Hero Lab doesn't reset it. To go back to full, type the maximum again.

Current HP is stored by character name. Two characters with the same name share one value, so give them different names.

## Tips

- One note with a `pf1e-party` block, pinned in a sidebar, makes a handy session dashboard.
- Keep a folder per party (`HeroLab/Tuesday`, `HeroLab/Saturday`) and switch the setting when you change games, or point the setting at `HeroLab` and use `characters:` to filter.
