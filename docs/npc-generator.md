# NPC generator

The NPC generator rolls a quick prose sketch of an ordinary person (a name, a job, a face, a personality, a line of dialogue and a secret) for when the players talk to someone you didn't plan for. It doesn't make up stats. It points you at the closest stat blocks already in your vault instead.

Open it with the **Generate NPC sketch** command or its ribbon icon (a single die).

## The sketch

| Section | What it holds |
| --- | --- |
| Name | First name and surname, with the name style it was built from. |
| Gender | Male, female or other. The name's ending follows it. |
| Role | Their day job and how well they're doing at it (their *standing*). |
| Appearance | Build, hair or facial hair, and one notable feature. |
| Personality | A core trait, a quirk, and what drives or scares them. |
| Quote | Something they might say. |
| Secret | Marked **GM only**. |
| Suggested stat blocks | Up to three stat blocks from your vault that fit the role and standing. |

The rolls are linked, not independent. The role is rolled first and sets the odds of everything after it: a sellsword is more likely to be seasoned and hard-edged, a beggar to be struggling and timid. The quote and secret also lean towards the personality.

## Picking before you roll

The row of pickers at the top fixes a field instead of rolling it:

| Picker | Choices |
| --- | --- |
| Name style | Wayfarer, Imperial, Northern, Gothic |
| Role | About 50 jobs, from innkeeper and watchman to embalmer and fortune-teller |
| Standing | Struggling, Steady, Seasoned, Formidable |
| Gender | Male, female, other |

Leave a picker on **Any** to roll it. Changing a picker rerolls the section it controls, and anything that would no longer fit (a new role brings a new standing unless you pinned one). **Clear picks** puts them all back to Any.

Picks last until you close Obsidian. They aren't saved as settings, so a style you pinned for one evening doesn't quietly skew next week's rolls.

## Locks and rerolling

Each section has a lock beside its heading.

- **Reroll** rolls every unlocked section again and keeps the locked ones.
- Locking a section keeps all of it. A locked Appearance keeps the build, the hair and the feature together.
- **Unlock all** clears every lock. When everything is locked, the button reads "Everything locked" and does nothing.

Locked parts still steer the rest. Keep a name and reroll gender, and the gender stays one that fits the name.

## Stat block suggestions

The generator scores every stat block in your vault against the rolled NPC:

- a stat block whose **name** contains a word tied to the role ("innkeep", "guard", "sexton"…), or
- whose **class** line has a class that suits the role (`commoner`, `expert`, `warrior`, `rogue`…),

ranked by how close its CR is to the NPC's standing:

| Standing | CR band |
| --- | --- |
| Struggling | 0–1 |
| Steady | 1–3 |
| Seasoned | 3–6 |
| Formidable | 6–10 |

Blocks whose name starts with "NPC", or whose `source:` is an NPC collection, rank a little higher. Blocks with no `class:` line rank lower, because they're usually monsters. A block that matches on neither name nor class is never suggested, so a bad roll shows "Nothing close in the vault" rather than a wrong answer. A class-only match is labelled **stand-in**.

Click a suggestion to open its note in a new tab.

Suggestions come from ` ```pf1e-statblock `, ` ```statblock ` and ` ```herolab ` blocks, the same index the [encounter tracker](encounters.md#how-monsters-are-found) uses. Turn them off with **Settings → PF1e Toolkit → Suggest stat blocks**.

## Export to note

**Export to note** saves the sketch as a Markdown note in the folder set in **Settings → PF1e Toolkit → NPC export folder** (default `NPC`). The folder is created if it doesn't exist. An existing note is never overwritten: a second "Mara Vosel" becomes `Mara Vosel 2.md`.

The note looks like this:

```markdown
---
name: Mara Vosel
gender: female
role: innkeeper
standing: steady
flavor: wayfarer
tags: [npc, generated]
---

# Mara Vosel

## Role
## Appearance
## Personality
## Quote
## Secret

*GM only.* …

## Suggested stat blocks

- [[Bestiary/Townsfolk|NPC Barkeep]] — "barkeep" in the name · expert 2 · CR 1
```

It's a starting point: edit it like any other note.
