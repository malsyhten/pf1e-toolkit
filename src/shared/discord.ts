/**
 * discord.ts
 *
 * One Discord webhook client for the whole toolkit.
 *
 * Before the merge this existed twice — pf1e-statblock posted save rolls and
 * pf1e-encounter posted initiative, attacks and its own saves, each with its
 * own copy of the settings and the same webhook URL pasted into both settings
 * tabs. This is the statblock copy, de-bundled 2026-09-11; PF1e Encounter's
 * version (message splitting, the initiative/attack posts) merges in here in
 * phase 3.
 *
 * Posting is a plain webhook, so a message can never carry Discord's "APP"
 * tag — only a genuine interaction response from the Mathfinder application
 * itself can. Failure falls back to the clipboard rather than losing the roll.
 *
 * Merged 2026-09-11 (phase 3): the encounter side's long-message splitting and
 * its Cloudflare `User-Agent` fix now apply to every post, including the stat
 * block save rolls that never had them.
 */
import { App, Notice, TFile, arrayBufferToBase64, normalizePath, requestUrl } from "obsidian";

export interface DiscordSettings {
	webhookUrl: string;
	username: string;
	avatarPath: string;
}

export const DEFAULT_DISCORD_SETTINGS: DiscordSettings = {
	webhookUrl: "",
	username: "PF1e Toolkit",
	avatarPath: "",
};

const MIME_BY_EXTENSION: Record<string, string> = {
	png: "image/png",
	jpg: "image/jpeg",
	jpeg: "image/jpeg",
	gif: "image/gif",
	webp: "image/webp",
};

/** Discord rejects a message over this length outright. */
const MESSAGE_LIMIT = 2000;

/** Discord sits behind Cloudflare, which 403s ("error code: 1010") any request without a
 * browser-shaped User-Agent — and Obsidian's `requestUrl` sends none of its own. Webhook posts
 * silently fell back to the clipboard for weeks before this was found (fixed 2026-09-09). Worth
 * remembering for any future outbound call to a Cloudflare-fronted host. */
const BROWSER_UA =
	"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/** Splits a message to Discord's per-message limit, breaking only on line boundaries — a full attack
 * combining several iteratives and natural attacks can run long enough to need it, the same reason
 * Mathfinder's own `bot.py` has `_send_lines`. Returns `[message]` unchanged when it already fits. */
export function splitForDiscord(message: string): string[] {
	if (message.length <= MESSAGE_LIMIT) return [message];
	const lines = message.split("\n");
	const chunks: string[] = [];
	let current: string[] = [];
	let currentLen = 0;
	for (const line of lines) {
		const added = line.length + 1;
		if (current.length > 0 && currentLen + added > MESSAGE_LIMIT) {
			chunks.push(current.join("\n"));
			current = [];
			currentLen = 0;
		}
		current.push(line);
		currentLen += added;
	}
	if (current.length > 0) chunks.push(current.join("\n"));
	return chunks;
}

async function copyToClipboardSilently(message: string): Promise<void> {
	try {
		await navigator.clipboard.writeText(message);
	} catch {
		// Nothing to do -- the message is already on screen in the notice.
	}
}

/** Posts `message`, or copies it to the clipboard when unconfigured or the request fails. */
export async function postToDiscord(settings: DiscordSettings, message: string, what = "message"): Promise<void> {
	if (!settings.webhookUrl) {
		new Notice(`No Discord webhook configured (PF1e Toolkit settings) — copying ${what} to clipboard instead.`);
		await copyToClipboardSilently(message);
		return;
	}
	try {
		for (const chunk of splitForDiscord(message)) {
			await requestUrl({
				url: settings.webhookUrl,
				method: "POST",
				contentType: "application/json",
				headers: { "User-Agent": BROWSER_UA },
				body: JSON.stringify({
					content: chunk,
					username: settings.username || undefined,
				}),
			});
		}
	} catch (e) {
		new Notice(`Failed to post ${what} to Discord (${e instanceof Error ? e.message : String(e)}) — copying to clipboard instead.`);
		await copyToClipboardSilently(message);
	}
}

export interface EditableMessage {
	title: string;
	text: string;
}

/** Adds to a webhook URL while keeping any query it already has (a `?thread_id=` one posts into a thread). */
function webhookEndpoint(webhookUrl: string, path: string, query: Record<string, string> = {}): string {
	const url = new URL(webhookUrl);
	url.pathname = url.pathname.replace(/\/+$/, "") + path;
	for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
	return url.toString();
}

/** Posts a message that can be changed later, or edits the one with `messageId`. Returns its id, or null
 * when the post to edit no longer exists. Throws on any other failure: unlike a dice roll, the caller
 * needs to know the post is out of date. A webhook can edit only the messages it sent itself. */
export async function upsertDiscordMessage(
	settings: DiscordSettings,
	message: EditableMessage,
	messageId: string | null
): Promise<string | null> {
	if (!settings.webhookUrl) throw new Error("no Discord webhook configured (PF1e Toolkit settings)");
	const payload = {
		embeds: [{ title: message.title, description: message.text, color: 0xc8a15e }],
		allowed_mentions: { parse: [] as string[] },
	};
	const res = await requestUrl({
		url: messageId
			? webhookEndpoint(settings.webhookUrl, `/messages/${messageId}`)
			: webhookEndpoint(settings.webhookUrl, "", { wait: "true" }),
		method: messageId ? "PATCH" : "POST",
		contentType: "application/json",
		headers: { "User-Agent": BROWSER_UA },
		body: JSON.stringify(messageId ? payload : { ...payload, username: settings.username || undefined }),
		throw: false,
	});
	// 10008 = Unknown Message. A bare 404 can also mean the webhook itself is gone, which is a real error.
	if (messageId && res.status === 404 && res.text.includes("10008")) {
		new Notice("That loot post was deleted in Discord. Post it again when you're ready.");
		return null;
	}
	if (res.status < 200 || res.status >= 300) throw new Error(`Discord answered ${res.status}`);
	return messageId ?? String(res.json.id);
}

/** Sets the webhook's own default avatar from a vault image. Discord has no per-message avatar, only a
 * URL this plugin has nowhere to host — but the webhook-edit endpoint takes raw base64, so a local file
 * works with no image host at all. */
export async function setWebhookAvatarFromVaultFile(app: App, settings: DiscordSettings): Promise<void> {
	const path = settings.avatarPath.trim();
	if (!settings.webhookUrl) {
		new Notice("Set a Discord webhook URL first.");
		return;
	}
	if (!path) {
		new Notice("Set a vault-relative path to the avatar image first.");
		return;
	}
	const extension = path.split(".").pop()?.toLowerCase() ?? "";
	const mime = MIME_BY_EXTENSION[extension];
	if (!mime) {
		new Notice(`Unrecognized image extension ".${extension}" — use png, jpg, gif, or webp.`);
		return;
	}
	const file = app.vault.getAbstractFileByPath(normalizePath(path));
	if (!(file instanceof TFile)) {
		new Notice(`Couldn't find "${path}" — check the vault-relative path (e.g. "assets/avatar.png").`);
		return;
	}
	let data: ArrayBuffer;
	try {
		data = await app.vault.readBinary(file);
	} catch {
		new Notice(`Couldn't read "${path}".`);
		return;
	}
	try {
		await requestUrl({
			url: settings.webhookUrl,
			method: "PATCH",
			contentType: "application/json",
			headers: { "User-Agent": BROWSER_UA },
			body: JSON.stringify({ avatar: `data:${mime};base64,${arrayBufferToBase64(data)}` }),
		});
		new Notice("Webhook avatar updated.");
	} catch (e) {
		new Notice(`Failed to update webhook avatar: ${e instanceof Error ? e.message : String(e)}`);
	}
}
