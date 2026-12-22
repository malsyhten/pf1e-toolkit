# Settings

All options are under **Settings → PF1e Toolkit**. Changes save as you type.

## Party HUD

| Setting | Default | Meaning |
| --- | --- | --- |
| HeroLab export folder | `HeroLab` | Vault-relative folder of Hero Lab `.txt` exports. Sub-folders are included. Changing it rescans straight away. See [Party HUD](party.md#setting-up-the-watched-folder). |

Exports that fail to parse are listed under this setting with the reason.

## Dice tray

| Setting | Default | Meaning |
| --- | --- | --- |
| History length | `30` | How many past rolls the [dice tray](dice-tray.md) keeps, from 1 to 200. Lowering it trims the history at once. |

## NPC generator

| Setting | Default | Meaning |
| --- | --- | --- |
| Suggest stat blocks | on | Show the closest stat blocks from your vault on each NPC. Off hides the section. |
| NPC export folder | `NPC` | Where **Export to note** saves NPCs. Created if missing. |

## Encounters

| Setting | Default | Meaning |
| --- | --- | --- |
| Easy up to | `0.5` | Highest monster-XP-to-party-budget ratio rated Easy. |
| Average up to | `1` | Highest ratio rated Average. |
| Challenging up to | `1.5` | Highest ratio rated Challenging. Anything above is Epic. |

See [XP difficulty](encounters.md#xp-difficulty) for how the ratio is worked out.

## OBS dice overlay

| Setting | Default | Meaning |
| --- | --- | --- |
| Post rolls to the dice overlay | off | Send saves, and attack crits and fumbles, to an overlay server you run. Leave it off unless you have one. |
| Overlay server URL | `http://127.0.0.1:8770/roll` | Where rolls are sent, as JSON. |

See [Discord and the OBS overlay](discord-and-overlay.md#obs-dice-overlay).

## Discord

| Setting | Default | Meaning |
| --- | --- | --- |
| Discord webhook URL | blank | Where rolls and initiative are posted. Blank means rolls are copied to the clipboard instead. |
| Loot webhook URL (optional) | blank | A separate channel for [loot](loot.md). Blank uses the webhook above. **Send test** posts a sample message. |
| Display name | `PF1e Toolkit` | The name posts appear under. |
| Avatar image (vault path) | blank | A png, jpg, gif or webp in your vault. **Upload** sets it as the webhook's own avatar. |
| Send test message | — | Posts a sample save roll, so you can check the name and avatar. |

See [Discord and the OBS overlay](discord-and-overlay.md) for setup.

## Where settings are stored

Settings, current PC HP, encounter state, loot reveals and the dice history are all kept in one file: `<vault>/.obsidian/plugins/pf1e-toolkit/data.json`.

That file holds your webhook URLs. Don't share it or commit it to a public repository. If you sync your vault, it syncs with it.
