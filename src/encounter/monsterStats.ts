/**
 * monsterStats.ts
 *
 * The handful of fields an encounter needs about a monster, mapped out of a
 * parsed stat block.
 *
 * Before phase 3 (2026-09-11) this was two files — `monsterYaml.ts` and
 * `heroLabStatblock.ts` — each with its own copy of a parser that already
 * existed in pf1e-statblock: the YAML dialect handling (`sanitizeYaml`,
 * `joinWrappedContinuations`, the `json: true` duplicate-key rule) and a port
 * of the Hero Lab section reader. Both are gone; this maps from the shared
 * parsers' output instead.
 *
 * The field extraction below is deliberately unchanged from those files, down
 * to reading `Monster_CR`/`Monster_XP` off the raw record rather than the
 * normalized `StatBlock` — `StatBlock` turns a missing CR into `""` and a
 * missing XP into `0`, while an encounter needs to know the difference
 * between "CR 0" and "no CR printed".
 */
import { parseYamlStatblockRecord } from "../statblock/parse/yaml-statblock";
import { parseHeroLabText } from "../statblock/parse/herolab-txt";
import { StatBlock } from "../statblock/types";
import { ParsedWeapon, parseWeaponLine } from "./weaponAttack";

export interface MonsterStats {
	name: string;
	cr: string | null;
	xp: number | null;
	ac: number | null;
	touch: number | null;
	flatFooted: number | null;
	hp: number | null;
	init: number | null;
	fort: number | null;
	ref: number | null;
	will: number | null;
	cmd: string | null;
	perception: number | null;
	/** Every weapon entry parsed out of `melee`/`ranged`, in stat-block order -- for the clickable
	 * attack-roll buttons. Empty (not null) when the monster has neither field or nothing parses. */
	attacks: ParsedWeapon[];
	sourceFile: string;
	/** The original fence body, verbatim — lets the encounter view re-render the exact same source
	 * through the stat block renderer for a "full stat block" toggle. */
	raw: string;
	/** Which fence this came from; the view renders `raw` back through the matching parser. */
	format: "yaml" | "herolab";
}

function asString(input: unknown): string | null {
	if (input === undefined || input === null) return null;
	const str = String(input).trim();
	return str ? str : null;
}

/** Reads the leading signed number and ignores any rider: "+2 (+4 underwater)" -> 2,
 * "+12/+2; chronosurge" -> 12, "60 (8d10+16)" -> 60.
 *
 * Changed in phase 3 (2026-09-11). The pre-merge version stripped every non-digit character and
 * parsed whatever was left, which read "+8 (+14 underwater)" as **814** and "+12/+2" as **122** —
 * the tracker showed initiative modifiers in the hundreds for the handful of stat blocks whose
 * numbers carry a conditional. Taking the leading value is what a GM reads off the block. */
function asNumber(input: unknown): number | null {
	if (input === undefined || input === null) return null;
	if (typeof input === "number") return Number.isFinite(input) ? input : null;
	const m = /^\s*([+-]?\d+(?:\.\d+)?)/.exec(String(input));
	if (!m) return null;
	const n = Number(m[1]);
	return Number.isFinite(n) ? n : null;
}

/** "14, touch 12, flat-footed 12 (+2 Dex, +2 natural)" -> {14, 12, 12}. Verbatim from the pre-merge
 * `monsterYaml.ts`, including its known weakness: it takes the first three digit groups before the
 * breakdown and ignores signs, so a negative touch AC ("27, touch -1, flat-footed 27") reads as 1.
 * Kept as-is deliberately — phase 3 is a move, not a fix — but see the toolkit note's known issues. */
export function parseAC(acText: string | null): { ac: number | null; touch: number | null; flatFooted: number | null } {
	if (!acText) return { ac: null, touch: null, flatFooted: null };
	const nums = acText.split("(")[0].match(/\d+/g);
	if (!nums || nums.length < 3) return { ac: null, touch: null, flatFooted: null };
	return { ac: parseInt(nums[0], 10), touch: parseInt(nums[1], 10), flatFooted: parseInt(nums[2], 10) };
}

/** "Fort +2, Ref +5, Will +5" -> {2, 5, 5}. */
export function parseSaves(savesText: string | null): { fort: number | null; ref: number | null; will: number | null } {
	if (!savesText) return { fort: null, ref: null, will: null };
	const m = /Fort\s*([+-]?\d+),?\s*Ref\s*([+-]?\d+),?\s*Will\s*([+-]?\d+)/i.exec(savesText);
	if (!m) return { fort: null, ref: null, will: null };
	return { fort: parseInt(m[1], 10), ref: parseInt(m[2], 10), will: parseInt(m[3], 10) };
}

function attacksFrom(raw: { melee?: string; ranged?: string } | undefined): ParsedWeapon[] {
	return [...parseWeaponLine(raw?.melee ?? null, "melee"), ...parseWeaponLine(raw?.ranged ?? null, "ranged")];
}

/** One ```statblock fence body -> MonsterStats. Null when the YAML doesn't parse or has no name,
 * which is the same tolerant failure the renderer has (it falls back to showing the source). */
export function parseMonsterYaml(source: string, sourceFile: string): MonsterStats | null {
	const d = parseYamlStatblockRecord(source);
	if (!d) return null;
	const name = asString(d.name);
	if (!name) return null;

	const { ac, touch, flatFooted } = parseAC(asString(d.AC));
	const { fort, ref, will } = parseSaves(asString(d.saves));

	return {
		name,
		cr: asString(d.Monster_CR),
		xp: asNumber(d.Monster_XP),
		ac,
		touch,
		flatFooted,
		hp: asNumber(d.HP),
		init: asNumber(d.INI),
		fort,
		ref,
		will,
		cmd: asString(d.CMD),
		perception: asNumber(d.perception),
		attacks: attacksFrom({ melee: asString(d.melee) ?? undefined, ranged: asString(d.ranged) ?? undefined }),
		sourceFile,
		raw: source,
		format: "yaml",
	};
}

/** One ```herolab fence body -> one MonsterStats per creature in it. */
export function parseHeroLabStatblocks(source: string, sourceFile: string): MonsterStats[] {
	return parseHeroLabText(source, { file: sourceFile }).map((sb: StatBlock) => {
		// Read the numbers off the raw lines the shared parser kept, not off its normalized StatBlock:
		// it turns a missing AC, save or Init into 0, and an encounter row must show "unknown" instead.
		const raw = sb.rawFields ?? {};
		const { ac, touch, flatFooted } = parseAC(raw.acLine ?? null);
		const { fort, ref, will } = parseSaves(raw.savesLine ?? null);
		const header = raw.header ?? "";
		const initLine = header.split("\n").map((l) => l.trim()).find((l) => /^Init\b/i.test(l)) ?? "";
		const initMatch = /Init\s*([+-]?\d+)/i.exec(initLine);
		const perceptionMatch = /Perception\s*([+-]?\d+)/i.exec(initLine);
		return {
			name: sb.name,
			cr: sb.cr ? sb.cr : null,
			// Hero Lab's plain-text export carries no XP value; the shared parser defaults it to 0.
			xp: null,
			ac,
			touch,
			flatFooted,
			hp: raw.hpLine ? parseInt(raw.hpLine, 10) : null,
			init: initMatch ? parseInt(initMatch[1], 10) : null,
			fort,
			ref,
			will,
			cmd: raw.cmd ?? null,
			perception: perceptionMatch ? parseInt(perceptionMatch[1], 10) : null,
			attacks: attacksFrom(raw),
			sourceFile,
			raw: source,
			format: "herolab" as const,
		};
	});
}

/** Regex-extract every YAML stat block fence body from a note's raw markdown: the toolkit's own
 * ```pf1e-statblock and the plain ```statblock. Both are searched whichever of them the toolkit
 * renders, because when Fantasy Statblocks owns `statblock`, `pf1e-statblock` is the only fence a
 * user can write toolkit cards in, and an encounter has to find those monsters too. */
export function extractStatblockFences(markdown: string): string[] {
	const fences: string[] = [];
	const re = /```(?:pf1e-)?statblock[^\S\n]*\r?\n([\s\S]*?)```/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(markdown)) !== null) fences.push(m[1]);
	return fences;
}

/** Regex-extract every ```herolab fence body from a note's raw markdown. */
export function extractHeroLabFences(markdown: string): string[] {
	const fences: string[] = [];
	const re = /```herolab[^\S\n]*\r?\n([\s\S]*?)```/gi;
	let m: RegExpExecArray | null;
	while ((m = re.exec(markdown)) !== null) fences.push(m[1]);
	return fences;
}
