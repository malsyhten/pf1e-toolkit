# Getting started

This walks you from a fresh install to a running encounter. Each step links to the full page for that feature.

## 1. Install

**From Obsidian:** **Settings → Community plugins → Browse**, search for "PF1e Toolkit", install it, then enable it.

**By hand:** download `main.js`, `manifest.json` and `styles.css` from the latest GitHub release and put them in `<your vault>/.obsidian/plugins/pf1e-toolkit/`. Reload Obsidian and enable **PF1e Toolkit** under **Settings → Community plugins**.

The toolkit works on desktop and mobile. It uses its own dark colour scheme whatever Obsidian theme you use.

## 2. Write a stat block

Make a note called `Bestiary` (any name works) and add a monster:

````markdown
```pf1e-statblock
name: Tunnel Gnasher
Monster_CR: 2
Monster_XP: 600
alignment: N
size: Small
type: magical beast
INI: +3
perception: +6
senses: darkvision 60 ft.
AC: 15, touch 14, flat-footed 12 (+3 Dex, +1 natural, +1 size)
HP: 22
hit_dice: 3d10+6
saves: Fort +5, Ref +6, Will +2
speed: 30 ft., burrow 10 ft.
melee: bite +6 (1d6+1/19-20), 2 claws +5 (1d3+1)
pf1e_stats: [12, 17, 14, 2, 13, 6]
```
````

Switch to Reading view (or Live Preview) and it renders as a card. Click **Fort**, **Ref** or **Will** to roll a save. Click the bite to roll the attack with damage.

With no Discord webhook set, each roll is copied to your clipboard and a notice tells you so. See [Stat blocks](statblocks.md) for every field.

> **Use `statblock` instead of `pf1e-statblock`?** Either works, unless another plugin (usually Fantasy Statblocks) already owns `statblock`. Then use `pf1e-statblock`. The encounter tracker finds monsters in both. See [Stat blocks](statblocks.md#which-fence-to-use).

## 3. Add your party

1. In Hero Lab, export each character as a **plain-text statblock** (`.txt`).
2. Put the files in a folder in your vault, for example `HeroLab/`.
3. In **Settings → PF1e Toolkit**, set **HeroLab export folder** to `HeroLab`.

Now add a party HUD to any note:

````markdown
```pf1e-party
```
````

It shows every character in the folder. Re-export from Hero Lab over the same file and the HUD updates by itself. See [Party HUD and character sheets](party.md).

## 4. Run an encounter

````markdown
```encounter
name: Gnashers in the cellar
monsters:
  - name: Tunnel Gnasher
    count: 3
```
````

The tracker lists your party and three Tunnel Gnashers, with an XP difficulty badge at the top.

1. Click **Roll Initiative**. Everyone without a number gets d20 + their modifier, and the order is posted (or copied).
2. Click **Next Turn** to move through the order. The round counter goes up when the order wraps.
3. Type into a combatant's HP field to track damage.
4. Click the ⊕ button beside a combatant's HP to add a condition, with an optional number of rounds.

See [Encounter tracker](encounters.md) for the rest.

## 5. Optional: connect Discord

If your group plays over Discord, create a webhook for your dice channel and paste its URL into **Settings → PF1e Toolkit → Discord webhook URL**. Rolls, initiative and loot then post there instead of to your clipboard. See [Discord and the OBS overlay](discord-and-overlay.md).

## Next steps

- [Loot packages](loot.md): reveal treasure to the table as it's identified.
- [Dice tray](dice-tray.md) and [NPC generator](npc-generator.md): ribbon tools for the session itself.
