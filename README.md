# PF1e Toolkit

Pathfinder 1st Edition tools for running games in Obsidian: stat blocks you can roll from, a party HUD built from Hero Lab exports, an encounter tracker, loot packages you reveal to your players over Discord, a dice tray and an NPC generator.

Everything is driven by code blocks in your notes, so your prep stays plain Markdown.

**Full documentation:** [docs/](docs/README.md). New here? Start with [Getting started](docs/getting-started.md).

## Features

### Stat blocks

Write a creature in a `statblock` (or `pf1e-statblock`) code block and it renders as a Pathfinder-style card. Click **Fort**, **Ref** or **Will** to roll a save, or an attack to roll it with damage.

````markdown
```pf1e-statblock
name: Goblin
Monster_CR: 1/3
Monster_XP: 135
race: Goblin
class: warrior 1
alignment: NE
size: Small
type: humanoid
subtype: (goblinoid)
INI: +6
perception: -1
senses: darkvision
AC: 16, touch 13, flat-footed 14 (armor +2, dex +2, shield +1, size +1)
HP: 6
hit_dice: 1d10+1
saves: Fort +3, Ref +2, Will -1
speed: 30 ft.
melee: short sword +2 (1d4/19-20)
ranged: short bow +4 (1d4/×3)
pf1e_stats: [11, 15, 12, 10, 9, 6]
```
````

A `herolab` block takes a Hero Lab plain-text statblock export pasted as-is.

If another plugin (such as Fantasy Statblocks) already handles `statblock` blocks, the toolkit leaves that fence alone and uses only `pf1e-statblock`.

### Party HUD and character sheets

Point **Settings → PF1e Toolkit → HeroLab export folder** at a folder of Hero Lab `.txt` exports. The toolkit watches it and keeps the party up to date.

````markdown
```pf1e-party
characters: [Aldric, Brynn]
showCompanions: true
```
````

Leave out `characters` to show everyone. A `pf1e-sheet` block with `character: Aldric` shows one character's full sheet. Current HP can be edited from the HUD, sheets and encounters.

### Encounter tracker

````markdown
```encounter
name: Ambush at the bridge
party: [Aldric, Brynn]
monsters:
  - name: Goblin
    count: 4
  - Goblin Dog
```
````

Monsters are matched by name against stat blocks in your vault. The tracker rolls initiative, tracks HP and conditions, shows the encounter's difficulty against the party's XP budget, and can post rolls and turn order to Discord.

### Loot packages

Prep treasure with its secrets, post it to your players with the magic and prices hidden, then reveal each item as they identify and appraise it.

````markdown
```loot
name: The crypt
items:
  - seen: "Rune-etched longsword, moderate transmutation aura"
    real: "+1 ghost touch longsword"
    value: 8315
    dc: "23 Spellcraft"
    notes: "Belonged to the old warden"
  - real: "240 gp in mixed coins"
    known: true
```
````

- `name` and each item's `real` are required.
- `seen` is what players see until it's identified. `value` stays hidden until appraised, and a plain number is read as gp.
- `dc` and `notes` are only ever shown to you.
- `known: true` makes an item public from the start.

Click **Post to Discord**, then **Identify** or **Appraise** per item. Each reveal edits the original post and announces itself in the channel.

### Dice tray and NPC generator

- **Open dice tray** (command and ribbon icon) opens a side panel for quick rolls with a history.
- **Generate NPC sketch** (command and ribbon icon) rolls a quick NPC, suggests the closest stat blocks already in your vault, and can export it to a note.

## Appearance

The toolkit uses its own dark colors, whichever Obsidian theme you pick. There is no light version yet.

## Network use

The toolkit makes no network requests unless you configure them:

- **Discord.** If you enter a Discord webhook URL in settings, rolls, initiative order and loot posts are sent to that webhook. You can set a separate webhook for loot. With no webhook set, rolls are copied to your clipboard instead. Anyone who has a webhook URL can post to its channel, so keep it private.
- **OBS dice overlay (off by default).** If you turn it on, saves and attack crits are sent as JSON to an overlay server you run yourself, by default `http://127.0.0.1:8770/roll`.

No telemetry, accounts or analytics.

## Installation

From Obsidian: **Settings → Community plugins → Browse**, search for "PF1e Toolkit", then install and enable it.

Manually: download `main.js`, `manifest.json` and `styles.css` from the latest release into `<vault>/.obsidian/plugins/pf1e-toolkit/`, then enable the plugin.

## Building

```sh
npm install
npm run build
```

## Legal

Pathfinder is a registered trademark of Paizo Inc. This plugin is not published, endorsed or specifically approved by Paizo. Apart from the names of the standard conditions and their numeric modifiers, it ships no rules text: stat blocks and treasure come from your own notes.

Code: MIT, see [LICENSE](LICENSE). Embedded fonts: SIL Open Font License 1.1, see `fonts/`.
