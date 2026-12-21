/**
 * overlay.ts
 *
 * Fire-and-forget POST to the BG3-style OBS dice overlay that lives outside
 * the vault at `~/code projects/mathfinder-obs-overlay` — the same overlay the
 * Mathfinder bot feeds, sharing one payload shape, so a roll made here and the
 * same roll made through `/gmattack` animate identically.
 *
 * Uses Obsidian's `requestUrl` rather than `fetch` so the request goes out from
 * the main process; a plain `fetch` from the renderer would die on the CORS
 * preflight. Deliberately not awaited and never fatal: the overlay is a
 * nice-to-have, and a rolled attack must post to Discord whether or not OBS is
 * up. Moved from pf1e-encounter's plugin class in phase 3 (2026-09-11).
 */
import { Notice, requestUrl } from "obsidian";
import type { OverlayEvent } from "../encounter/overlayEvents";

export interface OverlaySettings {
	enabled: boolean;
	url: string;
}

export const DEFAULT_OVERLAY_SETTINGS: OverlaySettings = {
	enabled: false,
	url: "http://127.0.0.1:8770/roll",
};

/** One unreachable-overlay notice per session — a broken overlay shouldn't nag on every roll. */
let failureNotified = false;

export function emitOverlayEvent(settings: OverlaySettings, event: OverlayEvent): void {
	if (!settings.enabled || !settings.url) return;
	void requestUrl({
		url: settings.url,
		method: "POST",
		contentType: "application/json",
		body: JSON.stringify(event),
	}).catch((e: unknown) => {
		// Silence made a broken overlay indistinguishable from a working one, so say it once per
		// session and log every occurrence for the console.
		console.error("[pf1e-toolkit] overlay POST failed", settings.url, e);
		if (!failureNotified) {
			failureNotified = true;
			const detail = e instanceof Error ? e.message : String(e);
			new Notice(
				`Dice overlay unreachable at ${settings.url} (${detail}). ` +
					"Rolls still post as normal. Turn it off in PF1e Toolkit settings to stop trying."
			);
		}
	});
}
