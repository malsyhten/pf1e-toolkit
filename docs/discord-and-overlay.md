# Discord and the OBS overlay

The toolkit makes no network requests until you configure one. There's no telemetry, account or analytics.

## What can be sent

| What | Where it goes | Requires |
| --- | --- | --- |
| Saves and attacks clicked on stat blocks | Discord webhook | A webhook URL |
| Saves and attacks clicked in encounters | Discord webhook | A webhook URL |
| Initiative order | Discord webhook | A webhook URL |
| Loot posts, edits and reveal messages | Loot webhook, or the main one | A webhook URL |
| Saves, and attack crits and fumbles | OBS overlay server | Overlay turned on |
| Webhook avatar image | Discord | You click **Upload** |

Dice tray rolls and NPC sketches are never sent anywhere.

## Without a webhook

Each roll is copied to your clipboard and a notice says so. Paste it into any chat. The same happens if a post fails (no connection, a deleted webhook): the roll is copied and the notice shows the error, so it isn't lost.

## Setting up a Discord webhook

You need the **Manage Webhooks** permission on the channel.

1. In Discord, open the channel's settings: **Edit Channel → Integrations → Webhooks → New Webhook**.
2. Click **Copy Webhook URL**.
3. Paste it into **Settings → PF1e Toolkit → Discord webhook URL**.
4. Optionally set a **Display name**.
5. Click **Send test message** and check the channel.

For loot in its own channel, make a second webhook there and paste it into **Loot webhook URL**.

> Anyone with a webhook URL can post to that channel. Keep it private, and delete the webhook in Discord if it leaks.

### Avatar

Discord webhooks can't change avatar per message, so the toolkit sets the webhook's own avatar once:

1. Put a png, jpg, gif or webp image anywhere in your vault.
2. Enter its vault-relative path in **Avatar image (vault path)**, for example `assets/dm-avatar.png`.
3. Click **Upload**.

### Message format

Rolls are plain Discord Markdown:

```
**Marsh Stalker** — Reflex save: `d20 (11) + 6` = **17**
```

Attacks use a short `diff` code block, so hits and damage show in colour:

````
**Marsh Stalker** — spear:
```diff
- Attack: d20 (19) + 8 = 27  threatens a critical (x3)! confirming: d20 (8) + 8 = 16
+ Damage: 1d8+4 [6] + 4 = 10
+ If confirmed (x3): [6, 2, 7] + 12 = 27
```
````

Messages longer than Discord's 2,000-character limit (a big full attack) are split into several posts at line breaks.

## OBS dice overlay

For streamers. If you run your own overlay server that animates rolls in OBS, the toolkit can send it rolls over HTTP.

1. Turn on **Post rolls to the dice overlay**.
2. Set **Overlay server URL** (default `http://127.0.0.1:8770/roll`).

What's sent:

- every save, from stat blocks and encounters;
- attacks only when they threaten a critical or roll a natural 1. Ordinary hits and misses aren't sent, so a full attack doesn't queue a flurry of animations.

Each roll is a `POST` with a JSON body:

```json
{
  "kind": "save",
  "who": "Marsh Stalker",
  "what": "Reflex Save",
  "d20": 11,
  "total": 17,
  "dc": null,
  "outcome": null,
  "mods": [{ "label": "Base", "value": 6 }],
  "flag": null
}
```

| Field | Values |
| --- | --- |
| `kind` | `"save"` or `"attack"` |
| `who`, `what` | Creature name; save or weapon name |
| `d20`, `total` | The die and the total |
| `dc`, `outcome` | Always `null`: the toolkit doesn't know the DC or target AC |
| `mods` | `[{label, value}]` |
| `flag` | `"crit"`, `"fumble"` or `null` |
| `confirm` | On a threatened crit: `{ "d20": …, "total": … }` for the confirmation roll |

If the server can't be reached, the roll still posts to Discord as normal. The toolkit shows one notice per session and logs each failure to the developer console.
