/**
 * weaponAttack.ts
 *
 * Dice logic ported from the Mathfinder Discord bot (`mathfinder/rolls.py`'s
 * `roll_d20`/`roll_dice`/`parse_weapon`/`parse_crit` and `bot.py`'s
 * `roll_weapon_attack`) so a monster's `melee`/`ranged` stat-block line can be
 * rolled — attack, damage, and (if it threatens) a critical confirmation —
 * with output formatted to match Mathfinder's own `/attack`/`/gmattack`
 * message exactly (the same "```diff" attack/damage block). Ported rather
 * than called into, for the same reason `initiativeMessage.ts` and the
 * Fort/Ref/Will save buttons roll locally: Mathfinder has no concept of
 * monsters/NPCs, only the player party.
 */

import { attackEvent, type OverlayEvent } from "./overlayEvents";

const DICE_RE = /^\s*(\d+)d(\d+)\s*([+-]\s*\d+)?\s*$/i;

export function rollD20(): number {
	return Math.floor(Math.random() * 20) + 1;
}

/** Roll a `NdM+K` expression. `mult` > 1 rolls the whole modified expression -- dice AND modifier --
 * that many times over and totals it, per PF1e's critical hit rule ("roll the damage, with all
 * modifiers, multiple times and total the results"): `1d6+7` at x3 is `(1d6+7)+(1d6+7)+(1d6+7)`,
 * i.e. 3d6+21, not 3d6+7. Returns [total, detail string]. Throws if the expression isn't recognized. */
export function rollDice(expr: string, mult = 1): [number, string] {
	const m = DICE_RE.exec(expr);
	if (!m) throw new Error(`unrecognized dice expression: ${expr}`);
	const count = parseInt(m[1], 10) * mult;
	const sides = parseInt(m[2], 10);
	const modVal = (m[3] ? parseInt(m[3].replace(/\s+/g, ""), 10) : 0) * mult;
	const rolls: number[] = [];
	for (let i = 0; i < count; i++) rolls.push(Math.floor(Math.random() * sides) + 1);
	const total = rolls.reduce((a, b) => a + b, 0) + modVal;
	let detail = `[${rolls.join(", ")}]`;
	if (modVal) detail += ` ${modVal > 0 ? "+" : "-"} ${Math.abs(modVal)}`;
	return [total, detail];
}

/** Which stat-block line an entry came off. A PF1e full attack is one routine or the other --
 * never a monster's melee and ranged options in the same round -- so the two are rolled separately. */
export type WeaponKind = "melee" | "ranged";

export interface ParsedWeapon {
	name: string;
	/** The `melee:`/`ranged:` field this entry was parsed out of. */
	kind: WeaponKind;
	/** Which " or " option of that field it belongs to ("longsword +10 (1d8+4) or 2 slams +8 (1d6+2)":
	 * the longsword is 0, the slams 1). Absent on attacks saved before options were split -- read as 0. */
	option?: number;
	/** In order from primary to last iterative -- rolling here only ever uses the first (best) one. */
	atkBonuses: number[];
	/** Null for a touch/special-quality-only attack (e.g. "touch +7 (attach)") -- no damage dice to roll. */
	damage: string | null;
	bonusDamage: string | null;
	bonusType: string | null;
	critRange: number;
	critMult: number;
	tags: string;
}

const WEAPON_RE = /^(.+?)\s+([+-]\d+(?:\s*\/\s*[+-]\d+)*)(?:\s*\((.*)\))?\s*$/i;
const INNER_RE =
	/^(\d+d\d+(?:\s*[+-]\s*\d+)?)((?:\s*\/\s*(?:\d{1,2}-20|[x×]\d+))*)(?:\s*plus\s+(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+([a-zA-Z][a-zA-Z ]*))?\s*([a-zA-Z ]*)$/i;

/** Parse a weapon's trailing crit info (e.g. "/19-20/x2", "/x3", "/18-20") into [threatLow, mult].
 * PF1e omits either half when it's the default, so unspecified means a threat range of just a
 * natural 20 and a x2 multiplier. */
export function parseCrit(blob: string): [number, number] {
	let threatLow = 20;
	let mult = 2;
	const rangeMatch = /(\d{1,2})-20/.exec(blob);
	if (rangeMatch) threatLow = parseInt(rangeMatch[1], 10);
	const multMatch = /[x×](\d+)/i.exec(blob);
	if (multMatch) mult = parseInt(multMatch[1], 10);
	return [threatLow, mult];
}

/** Parse one weapon entry like "+1 handaxe +8 (1d6+7/x3)", "rapier +8 (1d6+4/18-20)", a full-attack
 * entry with iteratives like "+1 longsword +11/+6/+1 (1d8+7/19-20)", or a natural attack with a bonus
 * energy rider like "bite +35 (2d6+23 plus 1d6 electricity)". Returns null only if the line doesn't
 * match "Name +N[/+N...]" at all. */
export function parseWeapon(weaponLine: string, kind: WeaponKind = "melee"): ParsedWeapon | null {
	const m = WEAPON_RE.exec(weaponLine.trim());
	if (!m) return null;
	const name = m[1].trim();
	const atkBonuses = m[2].split(/\s*\/\s*/).map((a) => parseInt(a, 10));
	const inner = m[3];
	if (inner !== undefined) {
		const im = INNER_RE.exec(inner.trim());
		if (im) {
			const [critRange, critMult] = parseCrit(im[2] ?? "");
			return {
				name,
				kind,
				atkBonuses,
				damage: im[1].replace(/\s+/g, ""),
				bonusDamage: im[3] ? im[3].replace(/\s+/g, "") : null,
				bonusType: (im[4] ?? "").trim() || null,
				critRange,
				critMult,
				tags: (im[5] ?? "").trim(),
			};
		}
	}
	return {
		name,
		kind,
		atkBonuses,
		damage: null,
		bonusDamage: null,
		bonusType: null,
		critRange: 20,
		critMult: 2,
		tags: inner ? inner.trim() : "",
	};
}

/** Split a `melee`/`ranged` line into its " or " options -- again only at paren depth 0. */
function splitOptions(text: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === "(") depth++;
		else if (ch === ")") depth--;
		else if (depth === 0) {
			const sep = /^\s+or\s+/i.exec(text.slice(i));
			if (sep) {
				out.push(text.slice(start, i));
				start = i + sep[0].length;
				i = start - 1;
			}
		}
	}
	out.push(text.slice(start));
	return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

/** Split a stat block's comma-joined `melee`/`ranged` line ("bite +10 (1d8+5), 2 claws +10 (2d4+5)")
 * into one string per weapon entry -- splitting only on a top-level comma (paren depth 0) so a damage
 * rider like "plus 1d6 electricity" or "(1d6+3 plus grab)" never gets cut in half. */
export function splitWeaponEntries(text: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === "(") depth++;
		else if (ch === ")") depth--;
		else if (ch === "," && depth === 0) {
			out.push(text.slice(start, i));
			start = i + 1;
		}
	}
	out.push(text.slice(start));
	return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

/** Parse every weapon entry out of a raw `melee`/`ranged` stat-block string, silently skipping any
 * entry that doesn't match "Name +N" at all (mirrors `parseMonsterYaml`'s own tolerant failure mode). */
export function parseWeaponLine(text: string | null | undefined, kind: WeaponKind = "melee"): ParsedWeapon[] {
	if (!text) return [];
	return splitOptions(text).flatMap((optionText, option) =>
		splitWeaponEntries(optionText)
			.map((entry) => parseWeapon(entry, kind))
			.filter((w): w is ParsedWeapon => w !== null)
			.map((w) => ({ ...w, option }))
	);
}

/** One rolled attack -- header/lines match Mathfinder's own `roll_weapon_attack` diff-block format
 * (`bot.py`) exactly: a plain header line, then a ` ```diff ` block whose `-`/`+` lines Discord colors
 * red/green (attack vs. damage), with a third `+` line for the crit-confirmed damage when it threatens.
 * `atkBonus` defaults to the weapon's primary bonus (the single-attack button's case) but a full-attack
 * roll passes each of `atkBonuses` in turn, one call per iterative/natural-attack copy.
 *
 * Returns the Discord message plus the OBS overlay event for this swing -- non-null only when the
 * attack threatens or fumbles, so an ordinary swing animates nothing. `who` is the combatant's plain
 * name (the header is markdown, so it can't double as one). */
export function rollWeaponAttack(
	header: string,
	weapon: ParsedWeapon,
	atkBonus: number = weapon.atkBonuses[0] ?? 0,
	who = ""
): { message: string; event: OverlayEvent | null } {
	const d20 = rollD20();
	const total = d20 + atkBonus;
	let atkLine = `Attack: d20 (${d20}) + ${atkBonus} = ${total}`;
	const event = attackEvent(who, weapon.name, d20, atkBonus, total, weapon.critRange);

	if (weapon.damage === null) {
		// Touch attack whose only effect is a special quality (e.g. "touch +7 (attach)") -- no damage
		// dice to roll or multiply on a crit.
		if (d20 === 1) atkLine += "  natural 1.";
		else if (d20 === 20) atkLine += "  natural 20!";
		if (weapon.tags) atkLine += ` (${weapon.tags})`;
		const block = "```diff\n" + `- ${atkLine}` + "\n```";
		return { message: `${header}\n${block}`, event };
	}

	let threatens = false;
	let confirmNote = "";
	if (d20 === 1) {
		atkLine += "  natural 1.";
	} else if (d20 >= weapon.critRange) {
		threatens = true;
		const nat20Note = d20 === 20 ? " natural 20!" : "";
		const confirmD20 = rollD20();
		const confirmTotal = confirmD20 + atkBonus;
		confirmNote = `${nat20Note}  threatens a critical (x${weapon.critMult})! confirming: d20 (${confirmD20}) + ${atkBonus} = ${confirmTotal}`;
		atkLine += confirmNote;
		// The overlay shows this roll but never says whether the crit confirmed -- neither this
		// plugin nor the bot knows the target's AC; that call stays with the GM.
		if (event) event.confirm = { d20: confirmD20, total: confirmTotal };
	}

	const [dmgTotalRaw, dmgDetailRaw] = rollDice(weapon.damage);
	let dmgTotal = dmgTotalRaw;
	let dmgDetail = dmgDetailRaw;
	let bonusNote = "";
	// PF1e doesn't multiply rider damage (energy, poison, etc.) on a critical hit unless the ability
	// says otherwise, so it's rolled once and added flat regardless of whether this attack threatens.
	if (weapon.bonusDamage) {
		const [bonusTotal, bonusDetail] = rollDice(weapon.bonusDamage);
		dmgTotal += bonusTotal;
		const typeNote = weapon.bonusType ? ` ${weapon.bonusType}` : "";
		bonusNote = ` + ${weapon.bonusDamage}${typeNote} ${bonusDetail}`;
	}
	const tagSuffix = weapon.tags ? ` (${weapon.tags})` : "";
	const dmgLine = `Damage: ${weapon.damage} ${dmgDetail}${bonusNote} = ${dmgTotal}${tagSuffix}`;

	const diffLines = [`- ${atkLine}`, `+ ${dmgLine}`];

	if (threatens) {
		const [critTotalRaw, critDetailRaw] = rollDice(weapon.damage, weapon.critMult);
		let critTotal = critTotalRaw;
		let critDetail = critDetailRaw;
		let critBonusNote = "";
		if (weapon.bonusDamage) {
			const [critBonusTotal, critBonusDetail] = rollDice(weapon.bonusDamage);
			critTotal += critBonusTotal;
			const typeNote = weapon.bonusType ? ` ${weapon.bonusType}` : "";
			critBonusNote = ` + ${weapon.bonusDamage}${typeNote} ${critBonusDetail}`;
		}
		diffLines.push(`+ If confirmed (x${weapon.critMult}): ${critDetail}${critBonusNote} = ${critTotal}${tagSuffix}`);
	}

	const block = "```diff\n" + diffLines.join("\n") + "\n```";
	return { message: `${header}\n${block}`, event };
}

const NATURAL_ATTACK_COUNT_RE = /^(\d+)\s+(.+)$/;

export interface FullAttackEntry {
	/** Display label for this swing -- the weapon's own name for a manufactured weapon's iterative,
	 * or the counted natural attack's name with the leading count stripped (e.g. "claws" for "2 claws"). */
	label: string;
	weapon: ParsedWeapon;
	atkBonus: number;
}

export interface AttackRoutine {
	kind: WeaponKind;
	/** The option's first attack name, for telling apart several " or " options of one kind. */
	label: string;
	attacks: ParsedWeapon[];
	/** Swings this routine rolls -- `expandFullAttack(attacks).length`, precomputed so callers can
	 * apply the "more than one swing" guard without expanding twice. */
	swings: number;
}

/** Group a monster's parsed attacks into the separate full-attack routines it could actually take.
 * A full attack in PF1e is one action: a creature with both a `melee:` and a `ranged:` line picks one
 * of them for the round, it doesn't swing and shoot in the same breath -- and likewise picks one
 * " or " option within a line -- so these are never rolled together. Returns only non-empty
 * routines, melee first, options in stat-block order. */
export function splitAttackRoutines(attacks: ParsedWeapon[]): AttackRoutine[] {
	const out: AttackRoutine[] = [];
	for (const kind of ["melee", "ranged"] as const) {
		const ofKind = attacks.filter((w) => w.kind === kind);
		const options = [...new Set(ofKind.map((w) => w.option ?? 0))];
		for (const option of options) {
			const inOption = ofKind.filter((w) => (w.option ?? 0) === option);
			out.push({ kind, label: inOption[0].name, attacks: inOption, swings: expandFullAttack(inOption).length });
		}
	}
	return out;
}

/** Expand a monster's full `attacks` list into the individual swings a "full attack" action rolls --
 * every iterative bonus of a manufactured weapon ("+11/+6/+1" -> three rolls, each against the same
 * damage/crit profile), and every copy of a counted natural attack ("2 claws" -> two separate rolls) --
 * porting Mathfinder's own `_expand_natural_attacks`/`/fattack` loop (`bot.py`) to a stat block's flat
 * weapon list (which has no separate "natural attacks" list to consult -- everything here came off one
 * `melee`/`ranged` line already split by `splitWeaponEntries`). */
export function expandFullAttack(attacks: ParsedWeapon[]): FullAttackEntry[] {
	const out: FullAttackEntry[] = [];
	for (const weapon of attacks) {
		const countMatch = weapon.atkBonuses.length === 1 ? NATURAL_ATTACK_COUNT_RE.exec(weapon.name) : null;
		if (countMatch) {
			const count = parseInt(countMatch[1], 10);
			const label = countMatch[2];
			for (let i = 0; i < count; i++) out.push({ label, weapon, atkBonus: weapon.atkBonuses[0] });
		} else {
			for (const atkBonus of weapon.atkBonuses) out.push({ label: weapon.name, weapon, atkBonus });
		}
	}
	return out;
}

/** Rolls every swing of a monster's full attack routine (see `expandFullAttack`) and joins them into
 * one Discord message, numbered "Attack 1 (label): ", "Attack 2 (label): ", ... same as Mathfinder's
 * own `/fattack`. Pass `attacks` for one routine only (see `splitAttackRoutines`) -- a monster's melee
 * and ranged options are separate full attacks, not one combined flurry. `routineLabel` names which
 * one in the header ("full attack (ranged)"), and is left off when the monster only has the one.
 *
 * The attack bonuses rolled are the stat block's own printed values, which already bake in any
 * secondary-natural-attack penalty (a bite listed at -5 off the creature's weapon attack is printed
 * that way); nothing is subtracted here on top of them.
 *
 * Collects an overlay event per swing that threatened or fumbled -- usually none, occasionally one;
 * the overlay plays them in sequence rather than overwriting itself. */
export function rollFullAttack(
	combatantName: string,
	attacks: ParsedWeapon[],
	routineLabel: string | null = null
): { message: string; events: OverlayEvent[] } {
	const entries = expandFullAttack(attacks);
	const routineNote = routineLabel ? ` (${routineLabel})` : "";
	const lines = [`**${combatantName}** — full attack${routineNote}:`];
	const events: OverlayEvent[] = [];
	entries.forEach((entry, i) => {
		const { message, event } = rollWeaponAttack(
			`Attack ${i + 1} (${entry.label}):`,
			entry.weapon,
			entry.atkBonus,
			combatantName
		);
		lines.push(message);
		if (event) events.push(event);
	});
	return { message: lines.join("\n"), events };
}
