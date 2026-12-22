# Stat blocks

A stat block code block renders a creature as a bestiary-style card. The saves and attacks on the card are buttons that roll and post the result.

There are two formats:

- **YAML** (` ```pf1e-statblock ` or ` ```statblock `): one `key: value` per line, written by hand or imported.
- **Hero Lab** (` ```herolab `): a Hero Lab plain-text statblock export, pasted as-is.

If a block can't be read at all, the toolkit shows its source text unchanged instead of a card, so nothing in your note disappears.

## Which fence to use

| Fence | Registered when |
| --- | --- |
| `pf1e-statblock` | Always. |
| `statblock` | Only when no other plugin claims it. If Fantasy Statblocks (`obsidian-5e-statblocks`) is enabled, the toolkit leaves `statblock` alone and shows a notice at startup. |
| `herolab` | Always. |

> **Encounter lookup:** the [encounter tracker](encounters.md) and the [NPC generator](npc-generator.md)'s suggestions search all three fences, whichever ones the toolkit renders. If Fantasy Statblocks owns `statblock`, the tracker still reads the YAML in those blocks, so a monster with the same `name:` in a Fantasy Statblocks block can be matched. Give toolkit monsters their own names if that happens.

## Rolling from the card

- **Fort / Ref / Will:** rolls d20 + the save bonus. The message reads like `**Tunnel Gnasher** — Fortitude save: d20 (14) + 5 = 19`.
- **Attack chips** (each entry on the Melee and Ranged lines): rolls the attack and its damage. If the d20 lands in the weapon's threat range, a confirmation roll is made and the message shows both the normal damage and the damage if the crit is confirmed. You decide whether the confirmation hits.
- An entry with iterative attacks (`+11/+6`) rolls every iteration in one message.

Rolls go to your Discord webhook, or to the clipboard if none is set. See [Discord and the OBS overlay](discord-and-overlay.md).

## YAML format

### A complete example

````markdown
```pf1e-statblock
name: Marsh Stalker
Monster_CR: 4
Monster_XP: 1200
source: Homebrew Bestiary, pg. 12
race: lizardfolk
class: ranger 3
alignment: N
size: Medium
type: humanoid
subtype: (reptilian)
INI: +2
perception: +9
senses: low-light vision
AC: 19, touch 12, flat-footed 17 (+4 armor, +2 Dex, +3 natural)
HP: 37
hit_dice: 3d8+2d10+10
saves: Fort +7, Ref +6, Will +2
saves_other: +2 vs. poison
speed: 30 ft., swim 15 ft.
melee: spear +8 (1d8+4/×3), bite +3 (1d4+1) or 2 claws +7 (1d4+3)
ranged: javelin +6 (1d6+3)
special_attacks: favored enemy (humans +2)
pf1e_stats: [16, 14, 15, 9, 12, 8]
BAB: 4
CMB: +7
CMD: 19
feats: Power Attack, Skill Focus (Stealth), Weapon Focus (spear)
skills: Perception +9, Stealth +12 (+16 in marshes), Swim +11
languages: Common, Draconic
special_qualities: hold breath, track +1
ecology:
  - name: Environment
    desc: temperate marshes
  - name: Organization
    desc: solitary or hunting party (2–4)
special_abilities:
  - name: Hold Breath (Ex)
    desc: Can hold its breath for a long time.
desc_short: A patient hunter that waits under the reeds.
```
````

### Field reference

Fields are grouped the way the card shows them. All of them are optional except `name`. A missing field is left off the card (or shown as 0 / a default where noted).

**Header**

| Field | Format | Notes |
| --- | --- | --- |
| `name` | text | Also the name the encounter tracker matches on. |
| `Monster_CR` | `1/3`, `4`, `12` | Shown as CR. |
| `Monster_XP` | number | Used for the encounter XP budget. Not worked out from CR, so set it if you want the budget to count this creature. |
| `source` | text | Shown as the source line. |
| `sources` | list of `name`/`desc` | Used when `source` is absent. The first entry becomes "Name, pg. desc". |
| `race`, `class` | text | For NPCs with class levels. |
| `alignment` | text | Defaults to `N`. |
| `size` | text | Defaults to `Medium`. |
| `type` | text | `humanoid`, `undead`, … |
| `subtype` | text | Outer brackets are optional: `(goblinoid)` and `goblinoid` both work. |
| `INI` | number | Initiative modifier. Rolls initiative in encounters. |
| `perception` | number | |
| `senses` | comma- or semicolon-separated list | |
| `aura` | text | |

**Defense**

| Field | Format | Notes |
| --- | --- | --- |
| `AC` | `16, touch 13, flat-footed 14 (breakdown)` | All three numbers are needed. The breakdown in brackets is optional. |
| `HP` | number | Maximum HP. Becomes the HP bar in encounters. |
| `hit_dice` | text | Shown after HP. |
| `HP_extra` | text | Extra HP notes (fast healing, regeneration…). |
| `saves` | `Fort +3, Ref +2, Will -1` | Each save becomes a roll button. |
| `saves_other` | text | Conditional save notes. |
| `defensive_abilities`, `immune`, `resist`, `weak` | list | |
| `DR` | text | `5/silver` |
| `SR` | number, optionally with a note | |

**Offense**

| Field | Format | Notes |
| --- | --- | --- |
| `speed` | text | `30 ft., fly 60 ft. (good)` |
| `melee`, `ranged` | attack line | See [Attack lines](#attack-lines). |
| `space`, `reach` | `10 ft.` | |
| `special_attacks` | list | |
| `spell-like_abilities`, `known_spells`, `spells_prepared` | list of `name`/`desc`, or one Hero Lab-style string | See [Spells](#spells). |
| `psychic_magic` | | Accepted without error. |

**Statistics**

| Field | Format | Notes |
| --- | --- | --- |
| `pf1e_stats` | `[Str, Dex, Con, Int, Wis, Cha]` | Write `-` or `None` for a missing score: `[18, 12, -, 2, 14, 10]`. |
| `BAB` | number | |
| `CMB`, `CMD` | number, optionally with a note | `CMD: 19 (23 vs. trip)` |
| `feats` | list | |
| `skills` | list of `Name +N (note)` | |
| `racial_modifiers` | text or list | |
| `languages`, `special_qualities` | list | |
| `gear` | list of `name`/`desc` | |

**Ecology and description**

| Field | Format | Notes |
| --- | --- | --- |
| `ecology` | list of `name`/`desc` | Entries named Environment, Organization (or Organisation) and Treasure are recognised. |
| `special_abilities` | list of `name`/`desc` | Rendered as titled paragraphs. |
| `desc_short` | text | Short description. |

`layout`, `tactics`, `battlestats`, `battleequipment` and `desc` are accepted so imported blocks don't break, but are not shown.

### Lists

Any "list" field takes either form:

```yaml
feats: Power Attack, Cleave, Toughness
```

```yaml
feats:
  - Power Attack
  - Cleave
  - Toughness
```

When a one-line list contains a semicolon, it is split on semicolons instead of commas. Use that when items have commas inside them: `immune: cold; paralysis, sleep effects`. Commas inside brackets never split an item.

### Attack lines

```yaml
melee: longsword +9/+4 (1d8+4/19-20), bite +4 (1d6+2) or 2 slams +8 (1d6+3)
```

- Separate attacks in one routine with commas.
- Separate alternative routines with ` or `.
- Write each attack as `name +bonus (damage)`. Iteratives are `+9/+4`.
- In the damage, the toolkit reads `NdM+K`, a threat range (`/19-20`) and a multiplier (`/×3` or `/x3`).
- `plus 1d6 fire` is rolled as bonus damage. It is added once and not multiplied on a crit. Other trailing text, such as `plus grab`, is kept as a note.
- A `touch` attack with no damage dice (`touch +7 (attach)`) rolls the attack only.

### Spells

The list form:

```yaml
spells_prepared:
  - name: ""
    desc: (CL 5th; concentration +8)
  - name: 3rd
    desc: fireball (DC 16)
  - name: 1st
    desc: magic missile, shield
```

Or one line, as Hero Lab writes it:

```yaml
known_spells: (CL 2nd; concentration +5) 1st (5/day)—mage armor, sleep (DC 14); 0 (at will)—detect magic, light; Bloodline Arcane
```

Both render the same way.

### Writing YAML that parses

The YAML reader is forgiving, so text copied from a PDF usually works:

- A value containing `: ` is quoted for you.
- A line that doesn't start with a known field name is joined onto the line above. This fixes text that wrapped when you pasted it.
- Control characters from PDF copies are removed.
- A field listed twice (two `special_abilities:` sections) doesn't break the block.

If a block still shows as plain text, check that list items under a field are indented and start with `- `, and that `name:` is present.

## Hero Lab format

Paste a Hero Lab plain-text statblock export into a `herolab` block exactly as exported:

````markdown
```herolab
Bandit Captain CR 3
Male human fighter 4
NE Medium humanoid (human)
Init +2; Senses Perception +5
--------------------
Defense
--------------------
AC 18, touch 12, flat-footed 16 (+6 armor, +2 Dex)
hp 34 (4d10+8)
Fort +6, Ref +3, Will +2
--------------------
Offense
--------------------
Speed 30 ft.
Melee mwk longsword +9 (1d8+5/19-20)
--------------------
Statistics
--------------------
Str 16, Dex 14, Con 14, Int 10, Wis 12, Cha 8
Base Atk +4; CMB +7; CMD 19
Feats Power Attack, Weapon Focus (longsword)
```
````

- The first line is `Name CR N`.
- Sections are a heading between two lines of dashes (5 or more). Recognised sections: Defense, Offense, Statistics, Ecology, Special Abilities.
- A lone line of dashes, not part of a heading, starts the next creature. One block can hold several creatures (a PC and an animal companion, say), and each gets its own card.
- Hero Lab exports carry no XP, so Hero Lab monsters count as 0 XP in the encounter budget.

For player characters, don't paste them into notes: put their exports in the watched folder instead (see [Party HUD](party.md)).
