/**
 * statblockSuggest.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 */
/**
 * statblockSuggest.ts
 *
 * Scores the vault's existing stat blocks against a rolled NPC and returns the
 * closest few.
 *
 * The generator deliberately does **not** build a stat block of its own: this
 * vault already holds ~3,700 of them (484 of which are generic NPC-codex
 * entries like "NPC Barmaid — commoner 5"), all authored to render in PF1e
 * Statblock and resolvable by name from a PF1e Encounter block. Inventing a
 * fresh set of numbers would produce something worse that none of those tools
 * could use, so the sketch stays prose and points at the real thing instead.
 *
 * Scoring is intentionally blunt -- a rolled NPC has three signals (role
 * keywords, fitting classes, a CR band from their standing) and the result is
 * a shortlist a GM eyeballs, not an answer. Nothing is returned unless it
 * matches on name or class, so a bad roll shows no suggestion rather than a
 * confidently wrong one.
 */
import { Role, Standing } from "./tables";
import { StatblockEntry } from "../shared/statblockIndex";

export interface Suggestion {
	entry: StatblockEntry;
	score: number;
	/** Short human reason, shown under the suggestion ("name match · commoner 5 · CR 3"). */
	why: string;
}

const SCORE_NAME_HINT = 4;
const SCORE_CLASS = 3;
const SCORE_CR_IN_BAND = 3;
const SCORE_CR_NEAR_BAND = 1;
/** Far enough off the rolled standing that the right job at the wrong power level stops being the
 * better answer -- without this a CR 1/2 pig farmer stays the top hit for a formidable one. */
const PENALTY_CR_FAR = -2;
const CR_FAR_DISTANCE = 3;
/** A generic codex NPC beats a named unique with a coincidentally similar name. */
const SCORE_GENERIC_NPC = 1;
/** The NPC Codex is nothing but ordinary people with jobs, which is exactly what this rolls -- without
 * this a "Serpentfolk Spy" outranks a human rogue for a hired investigator. */
const SCORE_NPC_CODEX = 2;
/** No `class:` line at all usually means a monster, not a person with a day job ("Dust Digger"
 * matching a gravedigger's "digger"). Still allowed through -- just ranked below real NPCs. */
const PENALTY_NO_CLASS = -1;

function matchesHint(name: string, hint: string): boolean {
	return new RegExp(`\\b${hint}`, "i").test(name);
}

function firstClassWord(cls: string | null): string | null {
	if (!cls) return null;
	const m = /[a-z]+/i.exec(cls);
	return m ? m[0].toLowerCase() : null;
}

function scoreEntry(entry: StatblockEntry, role: Role, standing: Standing): Suggestion | null {
	let score = 0;
	const reasons: string[] = [];

	const hit = role.hints.find((h) => matchesHint(entry.name, h));
	if (hit) {
		score += SCORE_NAME_HINT;
		reasons.push(`"${hit}" in the name`);
	}

	const clsWord = firstClassWord(entry.cls);
	const clsHit = entry.cls ? role.classes.find((c) => new RegExp(`\\b${c}\\b`, "i").test(entry.cls!)) : undefined;
	if (clsHit) {
		score += SCORE_CLASS;
		reasons.push(entry.cls ?? clsHit);
	} else if (clsWord) {
		reasons.push(entry.cls ?? clsWord);
	}

	// Role fit is what makes a suggestion useful; CR only ranks the ones that already fit.
	if (!hit && !clsHit) return null;

	if (entry.crValue !== null) {
		const distance = bandDistance(entry, standing);
		if (distance === 0) score += SCORE_CR_IN_BAND;
		else if (distance > CR_FAR_DISTANCE) score += PENALTY_CR_FAR;
		else score += SCORE_CR_NEAR_BAND;
		reasons.push(`CR ${entry.cr}`);
	}

	if (/^NPC\b/i.test(entry.name)) score += SCORE_GENERIC_NPC;
	if (entry.source && /npc codex/i.test(entry.source)) score += SCORE_NPC_CODEX;
	if (!entry.cls) score += PENALTY_NO_CLASS;

	// A match on class alone is "any commoner of about the right level", which is a genuinely useful
	// stand-in but reads as a non sequitur next to the NPC's job unless it says so.
	const why = hit ? reasons.join(" · ") : `stand-in · ${reasons.join(" · ")}`;
	return { entry, score, why };
}

/** Distance from the standing's band, for tie-breaking: 0 when inside it. */
function bandDistance(entry: StatblockEntry, standing: Standing): number {
	if (entry.crValue === null) return 99;
	if (entry.crValue < standing.crLow) return standing.crLow - entry.crValue;
	if (entry.crValue > standing.crHigh) return entry.crValue - standing.crHigh;
	return 0;
}

export function suggestStatblocks(
	entries: StatblockEntry[],
	role: Role,
	standing: Standing,
	limit = 3
): Suggestion[] {
	const scored: Suggestion[] = [];
	const seen = new Set<string>();
	for (const entry of entries) {
		const s = scoreEntry(entry, role, standing);
		if (!s) continue;
		// The same creature is often duplicated across notes (an SRD entry plus a
		// copy pasted into an adventure note) -- one row per name is enough.
		const key = entry.name.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		scored.push(s);
	}
	scored.sort(
		(a, b) =>
			b.score - a.score ||
			bandDistance(a.entry, standing) - bandDistance(b.entry, standing) ||
			a.entry.name.localeCompare(b.entry.name)
	);
	return scored.slice(0, limit);
}
