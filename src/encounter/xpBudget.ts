/**
 * xpBudget.ts
 *
 * Pathfinder 1e's CR->XP table (Core Rulebook Table 12-2) is standard and
 * reliable; used here in both directions — converting each monster's CR to
 * XP, and converting each PC's level to "the XP of a same-CR monster" as a
 * per-character budget baseline.
 *
 * The *difficulty banding thresholds* below (what ratio of budget counts as
 * Easy/Average/Challenging/Epic) are an approximation, not a transcription
 * of the book's own encounter-design table — hence they're exposed as
 * settings (`DifficultyThresholds`) rather than hardcoded, so the GM can
 * retune them against the Core Rulebook if these numbers feel off in play.
 */

const CR_XP_TABLE: [string, number][] = [
	["1/8", 50], ["1/6", 65], ["1/4", 100], ["1/3", 135], ["1/2", 200],
	["1", 400], ["2", 600], ["3", 800], ["4", 1200], ["5", 1600],
	["6", 2400], ["7", 3200], ["8", 4800], ["9", 6400], ["10", 9600],
	["11", 12800], ["12", 19200], ["13", 25600], ["14", 38400], ["15", 51200],
	["16", 76800], ["17", 102400], ["18", 153600], ["19", 204800], ["20", 307200],
];
const CR_XP_MAP = new Map(CR_XP_TABLE);

/** "3", "1/2", "CR 3", " 12 " -> normalized lookup key. */
function normalizeCr(cr: string): string {
	return cr.replace(/^\s*CR\s*/i, "").trim();
}

export function xpForCr(cr: string | null | undefined): number {
	if (!cr) return 0;
	const known = CR_XP_MAP.get(normalizeCr(cr));
	if (known !== undefined) return known;
	const n = parseFloat(cr);
	if (!Number.isFinite(n)) return 0;
	if (n > 20) return Math.round(307200 * Math.pow(2, (n - 20) / 2));
	// Unrecognized value below CR 20 (e.g. an odd fraction) — round to the nearest whole CR.
	return CR_XP_MAP.get(String(Math.max(1, Math.round(n)))) ?? 0;
}

export function xpForLevel(level: number): number {
	const clamped = Math.max(1, Math.min(20, Math.round(level)));
	return CR_XP_MAP.get(String(clamped)) ?? 400;
}

export interface DifficultyThresholds {
	easy: number;
	average: number;
	challenging: number;
}

export const DEFAULT_THRESHOLDS: DifficultyThresholds = {
	easy: 0.5,
	average: 1.0,
	challenging: 1.5,
};

export type Difficulty = "Easy" | "Average" | "Challenging" | "Epic";

export interface XpBudget {
	monsterXp: number;
	partyBudget: number;
	ratio: number;
	difficulty: Difficulty;
}

export function computeXpBudget(
	partyLevels: number[],
	monsterXpValues: number[],
	thresholds: DifficultyThresholds = DEFAULT_THRESHOLDS
): XpBudget {
	const partyBudget = partyLevels.reduce((sum, lvl) => sum + xpForLevel(lvl), 0);
	const monsterXp = monsterXpValues.reduce((sum, xp) => sum + xp, 0);
	const ratio = partyBudget > 0 ? monsterXp / partyBudget : 0;

	let difficulty: Difficulty = "Epic";
	if (ratio <= thresholds.easy) difficulty = "Easy";
	else if (ratio <= thresholds.average) difficulty = "Average";
	else if (ratio <= thresholds.challenging) difficulty = "Challenging";

	return { monsterXp, partyBudget, ratio, difficulty };
}
