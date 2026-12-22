# Troubleshooting

## A stat block shows as plain text

The YAML couldn't be read. Check that:

- the block has a `name:` line;
- list items under a field are indented and start with `- `;
- `name:`/`desc:` pairs under `special_abilities:`, `ecology:` and similar are lined up with each other.

See [Writing YAML that parses](statblocks.md#writing-yaml-that-parses).

## "already handles ```statblock blocks" notice at startup

Another plugin, usually Fantasy Statblocks, owns the `statblock` fence, so the toolkit didn't register it. Use `pf1e-statblock` for toolkit cards, or disable the other plugin and reload.

## An encounter says "no matching statblock found"

The tracker looks for a stat block whose `name:` matches the monster name exactly, ignoring case.

- Check the spelling, including plurals: `Goblin`, not `Goblins`.
- With `count: 3`, write the singular name. The tracker adds the numbers.
- The monster must be in a ` ```pf1e-statblock `, ` ```statblock ` or ` ```herolab ` block, in a Markdown note.
- If two notes define the same name, the first one found wins. Rename one of them.

## The XP budget looks too low

- Monsters with no `Monster_XP` field count as 0 XP, even if they have a CR. Add `Monster_XP`.
- Monsters from `herolab` blocks always count as 0 XP, since Hero Lab exports don't include XP.
- Unmatched monsters count as 0.
- A PC's level comes from the numbers in their Hero Lab race/class line. An unusual line can give the wrong level.

## An encounter forgot its state

Encounter state is keyed by the note's path and the line the block starts on. Adding lines above the block, or renaming the note, starts it fresh. The old state is still in `data.json` but isn't shown. See [Saved state](encounters.md#saved-state).

## The party HUD is empty

- Check **HeroLab export folder** in settings. It's relative to the vault root and is case-sensitive.
- Files must end in `.txt` and be Hero Lab **plain-text statblock** exports.
- Look for "Files that failed to parse" under the setting.
- Check the block's `characters:` filter.

## A character's HP won't reset after re-exporting

That's intended: once you've edited current HP, it's kept until you change it. Type the maximum into the HP field. See [Current HP](party.md#current-hp).

## Rolls are copied to the clipboard instead of posting

- No webhook is set, or the post failed. The notice says which, and why.
- Click **Send test message** in settings to check the webhook.
- A "403" or "404" usually means the webhook was deleted or the URL is incomplete.

## "That loot post was deleted in Discord"

Someone deleted the loot message. The block is back to **Not posted**. Click **Post to Discord** to post it again with everything revealed so far.

## "Dice overlay unreachable"

The overlay is turned on but nothing answers at the URL. Start your overlay server, fix the URL, or turn the overlay off. Discord posting isn't affected.

## Known limitations

- Monster XP isn't worked out from CR, and Hero Lab monsters have no XP.
- In encounter rows, a negative touch AC (`touch -1`) shows as positive.
- PCs in the encounter tracker have no save or attack buttons. Open their full sheet (▸) to read the numbers.
- Animal companions and familiars aren't added to encounters.
- Condition modifiers are added together without bonus-type stacking rules.
- There's no light colour scheme.
