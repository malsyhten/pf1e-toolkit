# Dice tray

The dice tray is a side panel for rolls that aren't on a stat block: skill checks, random tables, ability scores.

Open it with the **Open dice tray** command or its ribbon icon (a pair of dice). It opens in the right sidebar. Running the command again shows the tray you already have instead of opening a second one.

Rolls in the tray stay in Obsidian. They are not posted to Discord.

## Rolling

- **Formula box:** type a formula and press Enter or click **Roll**.
- **Dice / Mod steppers** and **quick dice** (d4, d6, d8, d10, d12, d20, d100): set the number of dice and a modifier, then click a die. The tray writes the formula it rolled into the box, so you can edit it and roll again.
- **Presets:** `4d6dl1` (ability score), `2d20kh` (roll twice, keep the higher), `2d20kl` (keep the lower), `d%` (percentile).

The result shows the total and each die. Dropped dice are struck through. A lone d20 that comes up 20 or 1 is flagged "Natural 20" or "Natural 1".

## Formula syntax

A formula is terms joined by `+` and `-`. Spaces are ignored.

| Term | Meaning | Example |
| --- | --- | --- |
| `NdM` | Roll N dice with M sides. N defaults to 1. | `3d6`, `d20` |
| number | A flat modifier. | `+5`, `-2` |
| `d%` | Percentile, same as `d100`. | `1d%` |
| `dF` | Fudge die: −1, 0 or +1. | `4dF` |
| `khN` / `klN` | Keep the N highest / lowest. N defaults to 1. | `2d20kh`, `4d6kh3` |
| `dhN` / `dlN` | Drop the N highest / lowest. | `4d6dl1` |
| `!` | Exploding: a die that rolls its maximum rolls again, and both count. Goes after any keep/drop. | `3d6!`, `4d6kh3!` |

Limits: 100 dice per term, 2 to 1,000 sides, and 100 explosions per die. Fudge dice can't explode. A formula the tray can't read shows an error instead of guessing.

Examples:

```
1d20+7
2d6+1d4+3
4d6dl1
1d%
2d20kh1+4
```

## History

Every roll goes to the history below, newest first, with its total and dice.

- Click ↺ on a row to roll that formula again ("same again, for the next guard").
- Click the bin icon to clear it.
- The history is saved, so it survives a reload. It keeps 30 rolls by default. Change that with **Settings → PF1e Toolkit → History length** (1 to 200).
