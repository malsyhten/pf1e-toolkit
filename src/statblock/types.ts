/**
 * types.ts
 *
 * The stat block model. Reconstructed on 2026-09-11 while de-bundling
 * pf1e-statblock's compiled `main.js` (the only copy of that plugin's code —
 * it never had a source project). esbuild erases types, so these interfaces
 * are recovered from the shape `mapYamlToStatBlock`/`parseCreatureChunk`
 * build and the renderers consume; the runtime behaviour they describe is
 * unchanged.
 *
 * Optionality follows the parsers: a field the YAML mapper can leave
 * `undefined` is optional here, which is why so much of it is.
 */

export interface ParseOptions {
	/** Vault path of the note the block came from, for `source.file` and the id fallback. */
	file?: string;
}

export interface ValueWithNote {
	value: number;
	note?: string;
}

export interface StatBlockSource {
	format: string;
	file?: string;
	book?: string;
}

export interface ArmorClass {
	total: number;
	touch: number;
	flatFooted: number;
	/** The parenthesised breakdown, or the raw line when it didn't parse. */
	breakdown: string;
}

export interface HitPoints {
	total: number;
	hitDice: string;
	notes?: string;
}

export interface SavingThrows {
	fort: number;
	ref: number;
	will: number;
	notes?: string;
}

export interface Attack {
	name: string;
	attackBonus: string;
	damage: string;
}

export interface AttackRoutine {
	attacks: Attack[];
	/** "or" on every routine after the first. */
	note?: string;
}

export interface NamedBlock {
	name: string;
	text: string;
}

export interface Speed {
	base: number;
	raw: string;
}

export interface Skill {
	name: string;
	modifier: number;
	note?: string;
}

export interface AbilityScores {
	str: number | null;
	dex: number | null;
	con: number | null;
	int: number | null;
	wis: number | null;
	cha: number | null;
}

export type AbilityKey = keyof AbilityScores;

export interface Ecology {
	environment?: string;
	organization?: string;
	treasure?: string;
}

export interface Defense {
	ac: ArmorClass;
	hp: HitPoints;
	saves: SavingThrows;
	defensiveAbilities?: string[];
	dr?: string;
	immune?: string[];
	resist?: string[];
	sr?: ValueWithNote;
	weaknesses?: string[];
}

export interface Offense {
	speed: Speed;
	melee?: AttackRoutine[];
	ranged?: AttackRoutine[];
	space?: number;
	reach?: number;
	specialAttacks?: string[];
	spellLikeAbilities?: NamedBlock[];
	knownSpells?: NamedBlock[];
	spellsPrepared?: NamedBlock[];
}

export interface Statistics {
	abilityScores: AbilityScores;
	baseAtk: number;
	cmb: ValueWithNote;
	cmd: ValueWithNote;
	feats: string[];
	/** Hero Lab exports carry traits; the YAML dialect has no field for them. */
	traits?: string[];
	skills: Skill[];
	languages?: string[];
	specialQualities?: string[];
	racialModifiers?: string;
	gear?: NamedBlock[];
}

/** The few source strings that survive parsing verbatim.
 *
 * The encounter tracker needs these: its attack buttons re-parse a weapon line with the Mathfinder
 * dice logic (crit ranges, damage expressions), which the structured `Attack` split above throws away,
 * and it prints CMD as written ("12 (16 vs trip)") rather than as a number plus a note. Added
 * 2026-09-11 in phase 3 so the encounter side could stop carrying its own second parser. */
export interface RawFields {
	melee?: string;
	ranged?: string;
	cmd?: string;
	/** Hero Lab only: the source lines, kept because this parser normalizes a missing AC, save or
	 * Init to 0 while the encounter tracker needs to tell "0" from "not printed". */
	header?: string;
	acLine?: string;
	hpLine?: string;
	savesLine?: string;
}

export interface StatBlock {
	id: string;
	source: StatBlockSource;
	name: string;
	cr: string;
	xp: number;
	race?: string;
	class?: string;
	alignment: string;
	size: string;
	type: string;
	subtypes?: string[];
	init: number;
	senses?: string[];
	aura?: string;
	perception: number;
	defense: Defense;
	offense: Offense;
	statistics: Statistics;
	ecology?: Ecology;
	specialAbilities?: NamedBlock[];
	description?: string;
	/** See RawFields — populated by both parsers, unused by the renderers. */
	rawFields?: RawFields;
}
