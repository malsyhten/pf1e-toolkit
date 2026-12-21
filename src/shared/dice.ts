/**
 * dice.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 *
 * In shared/ because it is the general dice engine (a GM typing 4d6dl1 at a
 * sidebar). The encounter tracker keeps its own narrow NdM+K roller in
 * encounter/weaponAttack.ts — that one exists to match the Mathfinder bot's
 * message format exactly, so the two answer different questions.
 */
/**
 * diceRoll.ts
 *
 * The dice engine behind the tray view. Pure: no Obsidian API, no I/O, so it
 * can be exercised straight from node.
 *
 * Scope is "what a PF1e table actually types", not a full dice DSL: N d M with
 * +/- terms, keep/drop highest/lowest (advantage, 4d6dl1 stat rolls),
 * exploding dice, `d%` and Fudge dice. Anything it can't parse throws with a
 * message the tray shows verbatim, rather than guessing at intent.
 *
 * (PF1e Encounter has its own `rollDice` for stat-block damage expressions.
 * That one exists to match the Mathfinder bot's output format exactly and is
 * deliberately narrow -- `NdM+K` only -- so this is a separate engine rather
 * than a shared one; they answer different questions.)
 */

export interface DieRoll {
	value: number;
	/** False for a die dropped by kh/kl/dh/dl -- shown struck through, not counted. */
	kept: boolean;
	/** True for a die rolled because the previous one exploded. */
	exploded: boolean;
}

export interface RolledTerm {
	/** The term as written ("4d6dl1", "5"). */
	text: string;
	/** +1 or -1, from the operator in front of it. */
	sign: 1 | -1;
	/** Null for a constant term. */
	rolls: DieRoll[] | null;
	/** The term's own total, before `sign` is applied. */
	value: number;
}

export interface RollResult {
	formula: string;
	total: number;
	terms: RolledTerm[];
	/** One-line plain text, for history rows and clipboard. */
	detail: string;
	/** The face of a lone d20 (for nat 20 / nat 1 highlighting); null otherwise. */
	natural: number | null;
}

const MAX_DICE = 100;
const MAX_SIDES = 1000;
/** A die that explodes forever (d1, or a cocked rule) must still terminate. */
const MAX_EXPLOSIONS = 100;

/** `[count]d<sides>[kh|kl|dh|dl][n]['!']`, or a plain integer. Sides may be a number, `%` (100) or
 * `F` (Fudge: -1/0/+1). */
const TERM_RE = /^(\d*)[dD](\d+|%|[fF])(?:(kh|kl|dh|dl)(\d*))?(!)?$/;

function rollDie(sides: number | "F"): number {
	if (sides === "F") return Math.floor(Math.random() * 3) - 1;
	return Math.floor(Math.random() * sides) + 1;
}

function parseSides(raw: string): number | "F" {
	if (raw === "%") return 100;
	if (raw.toLowerCase() === "f") return "F";
	return parseInt(raw, 10);
}

function rollDiceTerm(text: string, m: RegExpMatchArray): RolledTerm {
	const count = m[1] === "" ? 1 : parseInt(m[1], 10);
	const sides = parseSides(m[2]);
	const keepDrop = m[3] as "kh" | "kl" | "dh" | "dl" | undefined;
	const keepDropN = m[4] === "" || m[4] === undefined ? 1 : parseInt(m[4], 10);
	const explodes = m[5] === "!";

	if (count < 1) throw new Error(`"${text}": roll at least one die`);
	if (count > MAX_DICE) throw new Error(`"${text}": ${MAX_DICE} dice at a time is the limit`);
	if (sides !== "F" && (sides < 2 || sides > MAX_SIDES)) {
		throw new Error(`"${text}": dice need between 2 and ${MAX_SIDES} sides`);
	}
	if (explodes && sides === "F") throw new Error(`"${text}": Fudge dice can't explode`);

	const rolls: DieRoll[] = [];
	for (let i = 0; i < count; i++) {
		let value = rollDie(sides);
		rolls.push({ value, kept: true, exploded: false });
		// Exploding: a max-face die rolls again and both count.
		let bursts = 0;
		while (explodes && sides !== "F" && value === sides && bursts < MAX_EXPLOSIONS) {
			value = rollDie(sides);
			rolls.push({ value, kept: true, exploded: true });
			bursts++;
		}
	}

	if (keepDrop) {
		const keep = keepDrop === "kh" || keepDrop === "kl";
		const highest = keepDrop === "kh" || keepDrop === "dh";
		// Sort a copy of the indexes so the rolls stay in the order they came out.
		const order = rolls.map((r, i) => i).sort((a, b) => (highest ? rolls[b].value - rolls[a].value : rolls[a].value - rolls[b].value));
		const n = Math.min(keepDropN, rolls.length);
		const touched = order.slice(0, n);
		if (keep) {
			for (let i = 0; i < rolls.length; i++) rolls[i].kept = touched.includes(i);
		} else {
			for (const i of touched) rolls[i].kept = false;
		}
	}

	const value = rolls.filter((r) => r.kept).reduce((sum, r) => sum + r.value, 0);
	return { text, sign: 1, rolls, value };
}

/** Split on top-level +/-, keeping each term's own sign. */
function splitTerms(formula: string): { text: string; sign: 1 | -1 }[] {
	const cleaned = formula.replace(/\s+/g, "");
	if (!cleaned) throw new Error("Nothing to roll");
	const out: { text: string; sign: 1 | -1 }[] = [];
	let sign: 1 | -1 = 1;
	let start = 0;
	for (let i = 0; i < cleaned.length; i++) {
		const ch = cleaned[i];
		if ((ch === "+" || ch === "-") && i > 0) {
			out.push({ text: cleaned.slice(start, i), sign });
			sign = ch === "+" ? 1 : -1;
			start = i + 1;
		} else if ((ch === "+" || ch === "-") && i === 0) {
			sign = ch === "-" ? -1 : 1;
			start = 1;
		}
	}
	out.push({ text: cleaned.slice(start), sign });
	if (out.some((t) => t.text === "")) throw new Error(`Can't read "${formula}" — a term is missing`);
	return out;
}

export function rollExpression(formula: string): RollResult {
	const terms: RolledTerm[] = [];
	for (const { text, sign } of splitTerms(formula)) {
		const m = TERM_RE.exec(text);
		if (m) {
			terms.push({ ...rollDiceTerm(text, m), sign });
			continue;
		}
		if (/^\d+$/.test(text)) {
			terms.push({ text, sign, rolls: null, value: parseInt(text, 10) });
			continue;
		}
		throw new Error(`Can't read "${text}" — try 1d20+5, 4d6dl1, 2d20kh1`);
	}

	const total = terms.reduce((sum, t) => sum + t.sign * t.value, 0);

	// A lone d20 with no keep/drop is the case worth calling out as a natural 20/1.
	const diceTerms = terms.filter((t) => t.rolls !== null);
	const lone = diceTerms.length === 1 ? diceTerms[0] : null;
	const natural =
		lone && lone.rolls!.length === 1 && /^1?d20$/i.test(lone.text) ? lone.rolls![0].value : null;

	return { formula, total, terms, detail: formatDetail(terms, total), natural };
}

/** "1d20 (17) + 5 = 22" / "4d6dl1 (5, 3, ~~2~~, 6) = 14" */
export function formatDetail(terms: RolledTerm[], total: number): string {
	const parts = terms.map((t, i) => {
		const op = i === 0 ? (t.sign === -1 ? "-" : "") : t.sign === -1 ? " - " : " + ";
		const body = t.rolls
			? `${t.text} (${t.rolls.map((r) => (r.kept ? `${r.value}` : `~~${r.value}~~`)).join(", ")})`
			: t.text;
		return `${op}${body}`;
	});
	return `${parts.join("")} = ${total}`;
}
