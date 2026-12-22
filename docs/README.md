# PF1e Toolkit documentation

PF1e Toolkit is a set of Pathfinder 1st Edition GM tools for Obsidian. Everything runs from code blocks in your notes, so your prep stays plain Markdown and the toolkit only adds buttons and live state on top.

## Start here

- [Getting started](getting-started.md): install the plugin, set it up, and run a first encounter in about ten minutes.

## Features

| Page | Code block or command | What it does |
| --- | --- | --- |
| [Stat blocks](statblocks.md) | `pf1e-statblock`, `statblock`, `herolab` | Renders a creature as a card. Click saves and attacks to roll them. |
| [Party HUD and character sheets](party.md) | `pf1e-party`, `pf1e-sheet` | Live party cards and full sheets built from Hero Lab exports. |
| [Encounter tracker](encounters.md) | `encounter` | Initiative, HP, conditions, XP difficulty and Discord posting. |
| [Loot packages](loot.md) | `loot` | Treasure you post to Discord with the secrets hidden, then reveal item by item. |
| [Dice tray](dice-tray.md) | **Open dice tray** | A side panel for quick rolls, with a history. |
| [NPC generator](npc-generator.md) | **Generate NPC sketch** | Rolls a prose NPC and suggests stat blocks you already have. |

## Reference

- [Settings](settings.md): every option in **Settings → PF1e Toolkit**.
- [Discord and the OBS overlay](discord-and-overlay.md): what gets sent where, and how to set up a webhook.
- [Troubleshooting](troubleshooting.md): common problems and known limitations.
- [Development](development.md): building from source, the code layout, and how saved state works.

## Conventions in these pages

- **Code block** means a fenced block in a note, written with three backticks and a name: ` ```encounter `.
- Option names inside blocks are case-sensitive (`showCompanions`, not `showcompanions`). Character and monster *names* are not.
- Example characters and creatures in these pages are made up. Use your own.
