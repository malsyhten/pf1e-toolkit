# Encounter tracker

An `encounter` code block becomes a combat tracker: your party plus the monsters you list, in initiative order, with HP, conditions, save and attack buttons, and an XP difficulty rating.

## Writing an encounter

````markdown
```encounter
name: Ambush at the ford
party: [Aldric, Brynn]
monsters:
  - name: Marsh Stalker
    count: 2
  - Bog Hound
```
````

| Option | Default | Meaning |
| --- | --- | --- |
| `name` | `Encounter` | Shown as the tracker's title, and in the reset prompt. |
| `party` | everyone | Which characters from the [watched folder](party.md) take part. A character is included when its name contains any entry, ignoring case. Leave it out to include the whole party. |
| `monsters` | none | Each entry is either a name, or `name` plus `count`. With a count above 1, the copies are numbered: "Marsh Stalker 1", "Marsh Stalker 2". |

The block is ordinary YAML. If it doesn't parse, you get an empty encounter called "Encounter".

### How monsters are found

Each monster name is matched, ignoring case, against the `name` of every stat block in your vault. The first match wins if two notes define the same name.

- The search covers ` ```pf1e-statblock `, ` ```statblock ` and ` ```herolab ` blocks in any note.
- A name with no match still gets a row, marked "no matching statblock found", with no HP or stats. Fix the name or add the stat block and the row fills in by itself.

The index updates as you edit notes, so a stat block you write mid-session is available straight away.

## The tracker

### Header

- **Difficulty badge:** Easy, Average, Challenging or Epic, with the monsters' total XP against the party's budget. See [XP difficulty](#xp-difficulty).
- **Round and turn:** "Round 2 — Brynn's turn".

### Toolbar

| Button | What it does |
| --- | --- |
| **Roll Initiative** | Rolls d20 + initiative modifier for everyone who has no initiative yet, then posts the full order. Values you typed in by hand are kept. |
| **Next Turn** | Moves to the next combatant. After the last one it goes back to the top, adds a round, and counts down conditions. |
| ↺ (reset) | After you confirm, clears HP, initiative, conditions, round and turn for everyone. Monsters added with **+ Add Enemy** stay. PC HP is not reset (it's shared with the party HUD). |
| **+ Add Enemy** | Adds a monster by name and count at the table, without editing the note. |

### Each row

- **Initiative:** type a number to set it by hand. Rows are sorted highest first. Ties keep the order they're listed in. Rows with no initiative sit at the bottom.
- **PC / Monster badge, name and CR.**
- 👁 **(monsters only):** hides the monster's name in Discord posts. Hidden monsters show as "Enemy 1", "Enemy 2"… in the initiative message. The number is the monster's position among all monsters, so it doesn't change when you hide or show another one.
- **▸ Full stat block:** opens the creature's full card (or the PC's sheet) under the row. Saves and attacks on it roll as usual.
- **HP:** an editable current HP with a bar and a status: Healthy, Bloodied (half or less), Critical (a quarter or less) or Down (0 or less). PC HP is the same value the [party HUD](party.md#current-hp) shows.
- **⊕ conditions:** opens a picker. Choose a condition and, optionally, how many rounds it lasts.
- **AC / T / FF and CMD**, adjusted for conditions (see below).
- **F / R / W:** save buttons (monsters).
- **Attack buttons:** one per weapon on the stat block, plus **Full Attack** when a routine has more than one attack. A monster with both melee and ranged routines gets one Full Attack button for each.
- 🗑 **Remove:** moves the row to a **Removed** list at the bottom. **Restore** brings it back. Monsters added with **+ Add Enemy** also have **Delete**, which removes them for good.

### Conditions

Conditions come from a fixed list of the standard condition names. Each shows as a chip with its rounds left, if you gave a number. Click × to remove one.

On every **Next Turn** that starts a new round, timed conditions count down by one. When one reaches 0 it's removed and a notice tells you: "Condition expired — Brynn: Shaken".

Where a condition changes a number, the row shows it:

- AC, touch and flat-footed are adjusted directly. Conditions that deny Dex to AC drop AC and touch to the flat-footed value.
- Other flat modifiers are listed under the stats, for example `Atk -2 · Saves -2 · Skills -2`.
- Modifiers that only apply in some situations (against melee only, Str- and Dex-based skills only) aren't folded into the totals. Hover the line to see them.

Modifiers from several conditions are added together. The tracker doesn't apply bonus-type stacking rules, so check unusual combinations yourself. The toolkit ships no rules text, only the numbers.

## XP difficulty

The budget compares the monsters' XP to the party's:

- **Monster XP** is the sum of `Monster_XP` from each matched stat block. Unmatched monsters, Hero Lab monsters, and stat blocks with no `Monster_XP` count as 0.
- **Party budget** is the sum, for each PC, of the XP of a creature with CR equal to the character's level. Level is the total of the class levels in the character's Hero Lab descriptor line.
- **Difficulty** is the ratio of monster XP to party budget, compared with the thresholds in [Settings](settings.md#encounters):

| Ratio up to | Difficulty |
| --- | --- |
| 0.5 (default) | Easy |
| 1.0 | Average |
| 1.5 | Challenging |
| above | Epic |

These thresholds are a tunable approximation, not the Core Rulebook's encounter table. Adjust them if they don't match how your table plays.

## Saved state

Initiative, monster HP, conditions, round, turn, hidden names and added enemies are saved in the plugin's data, keyed by the note's path and the line the block starts on. They survive restarts.

Because the key includes the line number, adding or removing lines **above** an encounter block makes it start fresh. Add new text below running encounters, or finish the fight first. Renaming the note has the same effect.

Changing the `monsters:` list keeps the state of rows that still exist. Rows are matched by position: the 2nd copy of the 1st entry, and so on.

## What gets posted

| Action | Message |
| --- | --- |
| Roll Initiative | `**Initiative order:**` and a numbered list, with the d20 and modifier for anyone just rolled. |
| Save button | `**Name** — Fortitude save: d20 (14) + 5 = 19` |
| Attack / Full Attack | The attack, damage, and any critical confirmation, as a short `diff` code block. |

Messages go to your Discord webhook, or the clipboard if none is set. Saves and attack crits or fumbles also go to the OBS overlay if you turned it on. See [Discord and the OBS overlay](discord-and-overlay.md).
