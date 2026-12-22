# Development

## Building

You need Node.js 18 or later.

```sh
npm install
npm run build   # type-check, then a minified production bundle
npm run dev     # unminified, with inline source maps; rebuilds on every save until you stop it
```

Both write `main.js` to the project root. `styles.css` is checked in, not built. The fonts are inlined into it as base64: after changing a font, run `node fonts/embed-fonts.mjs`.

To try a build, copy `main.js`, `manifest.json` and `styles.css` into a test vault's `.obsidian/plugins/pf1e-toolkit/` folder and reload Obsidian (or toggle the plugin off and on). Use a test vault, not your campaign vault, while developing.

There is no automated test suite yet. The parsers and the dice engine (`src/shared/dice.ts`, `src/statblock/parse/`, `src/encounter/xpBudget.ts`, `src/shared/statblockIndex.ts`'s `indexBlocks`) have no Obsidian imports, so they can be run directly from Node.

## Code layout

```
src/
  main.ts                 Plugin entry: loads settings, registers each feature, wires shared services
  settings.ts             The one settings document, its defaults, and the settings tab
  shared/
    discord.ts            Webhook posts and edits, clipboard fallback, message splitting
    overlay.ts            Fire-and-forget POST to the OBS overlay
    dice.ts               Dice-tray formula engine
    heroLab.ts            Hero Lab parser for player characters
    statblockIndex.ts     Vault-wide index of pf1e-statblock/statblock/herolab blocks (encounters, NPC suggestions)
    blockClicks.ts        Stops clicks inside a rendered block from opening the editor
  statblock/
    feature.ts            pf1e-statblock / statblock / herolab processors and the card
    types.ts              The StatBlock model
    parse/                YAML-dialect and Hero Lab-text parsers
    render/               Card sections (header, defense, attacks, body, abilities)
  party/                  pf1e-party / pf1e-sheet processors, character store, HP overrides
  encounter/              encounter processor, combat state, conditions, XP budget, weapon rolls
  loot/                   loot processor, config parser, reveal state, player-facing text
  gm/                     NPC generator (tables, rolling, modal, export, suggestions) and dice tray view
fonts/                    Embedded fonts (OFL) and the script that inlines them into styles.css
```

Each feature exposes a `register…Feature(plugin, deps)` function. Features don't read settings or call each other directly: `main.ts` passes each one only the callbacks it needs. Shared pieces:

- The encounter feature owns the `StatblockIndex`. The NPC generator reads the same instance.
- The party feature's `CharacterStore` and `HpOverrideController` are passed to the encounter feature, so PC HP edits show everywhere.
- Every outbound message goes through `postToDiscord` or `upsertDiscordMessage` in `shared/discord.ts`.

## Saved data

Everything lives in the plugin's `data.json` as one `ToolkitSettings` object (`src/settings.ts`), with a section per feature:

| Key | Holds |
| --- | --- |
| `discord` | Webhook URL, display name, avatar path |
| `overlay` | Overlay on/off and URL |
| `party.watchFolder` | Hero Lab folder |
| `party.hpOverrides` | Current HP per character, keyed by lower-cased name |
| `encounter.thresholds` | Difficulty bands |
| `encounter.encounters` | Combat state per block, keyed `notePath::lineStart` |
| `loot.webhookUrl` | Optional loot webhook |
| `loot.packages` | Reveal state and Discord message id per package, keyed `notePath::package name` (lower-cased) |
| `gm` | NPC folder, suggestion toggle, dice history and its length |
| `meta` | Left over from the one-time migration of the four earlier plugins' data. Unused. |

`withDefaults()` fills in anything missing, so a new field only needs a default there. No migration step is needed for additive changes.

## Conventions

- **No network by default.** Nothing may send a request unless the user configured where it goes. Use Obsidian's `requestUrl`, not `fetch`.
- **No rules text.** The repository is public. Ship numbers and standard names only (see `encounter/conditionEffects.ts`). Creatures and treasure come from the user's notes.
- **No setting-specific names** in generated content (`gm/tables.ts`) or examples.
- **A broken block shows its source.** Parsers return `undefined` rather than throwing, and the processor falls back to a `<pre>` of the original text.
- **Player-facing text in one place.** For loot, everything players can read is built in `loot/lootMessage.ts`, so secrets can't leak from elsewhere.

## Releasing

1. Bump the version in `manifest.json` and `package.json`, and add `"<version>": "<minAppVersion>"` to `versions.json`.
2. `npm run build`.
3. Commit, then create a GitHub release whose tag is exactly the version (no `v` prefix).
4. Attach `main.js`, `manifest.json` and `styles.css` to the release as separate files.
