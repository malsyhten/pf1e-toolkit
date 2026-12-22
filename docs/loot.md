# Loot packages

A `loot` code block holds a treasure haul with its secrets. You post it to Discord with magic items unidentified and prices hidden, then reveal each item as the players identify or appraise it. Each reveal edits the original post and adds a short announcement in the channel.

Loot needs a Discord webhook. Without one, the post is copied to your clipboard instead, and later reveals have nothing to edit.

## Writing a package

````markdown
```loot
name: The drowned chapel
items:
  - seen: "Silver-chased longsword, faint transmutation aura"
    real: "+1 longsword"
    value: 2315
    dc: "17 Spellcraft"
    notes: "Engraved with the old prior's mark"
  - seen: "Stoppered vial of cloudy liquid"
    real: "Potion of cure light wounds"
    value: 50
    dc: "15 Spellcraft"
  - seen: "Small carved idol"
    real: "Jade idol"
    value: "300 gp (or 450 to a collector)"
  - real: "180 gp in mixed coins"
    known: true
```
````

### Package options

| Option | Required | Meaning |
| --- | --- | --- |
| `name` | yes | The post's title. Each loot block in a note needs its own name. |
| `items` | yes | At least one item. |

### Item options

| Option | Required | Shown to players | Meaning |
| --- | --- | --- | --- |
| `real` | yes | once identified | What the item really is. |
| `seen` | no | until identified | What the players see before they identify it. Without it, they see "Unidentified item". |
| `value` | no | once appraised | A plain number is read as gold (`2315` → "2,315 gp"). Anything else is shown as typed. |
| `dc` | no | never | A reminder for you, shown as "DC 17 Spellcraft". |
| `notes` | no | never | Anything else for your eyes only. |
| `known` | no | — | `true` makes the item public from the start: name and value are shown, with no buttons. Use it for coins and mundane gear. |

Put text in quotes when it contains a colon (`seen: "Note: smells of smoke"`). If the block can't be read, the toolkit says so in red above the items and won't post until it's fixed.

## At the table

The block shows every item with all its secrets, plus what the players currently see.

1. Click **Post to Discord**. Players see each item's `seen` text with *value unknown*, and known items in full.
2. When they identify an item, click **Identify**. The post updates to show the real name (with the old description after it), and a message reads "✨ **Identified!** Stoppered vial of cloudy liquid → **Potion of cure light wounds**".
3. When they appraise it, click **Appraise**. The post shows the value, with a "💰 **Appraised!**" message.
4. **Hide again** takes back both reveals for that item, in case you clicked the wrong one. It edits the post but sends no announcement.

You can identify and appraise in either order. The status beside the title tells you whether the Discord post matches the block:

| Status | Meaning |
| --- | --- |
| Not posted | Nothing in Discord yet. Reveals made now are saved and appear when you post. |
| Discord post is up to date | The post shows exactly what the block would post now. |
| Discord post is out of date | You edited the block, or an update failed. Click **Update post**. |

Buttons are disabled while a request to Discord is in progress, so a double click can't post twice.

## Where it posts

Loot uses **Settings → PF1e Toolkit → Loot webhook URL** if you set one, and otherwise the main Discord webhook. Use a separate webhook to keep loot in its own channel. **Send test** beside the setting checks it.

A package that's already posted stays in its original channel. To move it, delete the message in Discord: the block goes back to **Not posted** at your next reveal or update, and you can post it again.

## Saved state

What's been revealed, and which Discord message the package lives in, are saved in the plugin's data, never in the note. They are keyed by the note's path and the package name, so:

- Text above or below the block can change freely.
- Renaming or moving the note keeps the state.
- Renaming the package (`name:`) starts it fresh, as a new package.
- Each item is tracked by its `real` name. Editing `seen`, `value`, `dc` or `notes` keeps its reveals. Changing `real` makes it a new, unrevealed item.

## Limits

A whole package must fit in one Discord embed (about 4,000 characters). If it's longer, the toolkit tells you to split it into two blocks.
