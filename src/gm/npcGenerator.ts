/**
 * npcGenerator.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 */
/**
 * npcGenerator.ts
 *
 * Rolls one NPC sketch by picking a region-flavor, composing a name from
 * that flavor's syllable fragments, and rolling on the personality/quote
 * tables — see tables.ts for the authored content itself.
 *
 * Rerolling is per-field: `generateNpc(previous, locks)` keeps the locked
 * parts of `previous` and rolls the rest, which is how the modal keeps the
 * name it likes while rolling for a personality that fits it. The lock
 * groups match what the card shows as one line, not the underlying tables — a
 * locked "Appearance" holds all three of its rolls, because a GM who likes a
 * described face means the whole face.
 *
 * Since 2026-09-28 the rolls are no longer independent. They happen in
 * dependency order -- role, then gender, then name, then everything the role
 * and personality colour -- and each later roll reads what's already settled
 * (locked or freshly rolled alike):
 *
 *   - the name ending follows the gender, and a kept name narrows which
 *     genders can roll under it (likewise a kept bearded face);
 *   - the role sets the odds of each standing and of each name flavor;
 *   - personality, notable feature, quote and secret are weighted toward
 *     entries sharing mood tags with the role (and, for quote and secret,
 *     with the personality too).
 *
 * `pins` are the modal's "pick before rolling" choices. A pinned field is set
 * rather than rolled, but a lock still wins over a pin: the modal unlocks a
 * section whenever its pin changes, so the two never actually disagree.
 */
import {
	NAME_FLAVORS,
	NameFlavor,
	NameGender,
	Gender,
	rollGender,
	endingsFor,
	gendersFor,
	resolveGendered,
	CORE_TRAITS,
	QUIRKS,
	MOTIVATIONS_FEARS,
	BUILDS,
	HAIR_FEATURES,
	HairEntry,
	NOTABLE_FEATURES,
	QUOTES,
	SECRETS,
	ROLES,
	Role,
	STANDINGS,
	Standing,
	DEFAULT_STANDING_WEIGHTS,
	Entry,
	Tag,
} from "./tables";

export interface GeneratedNpc {
	flavor: NameFlavor;
	firstName: string;
	surname: string;
	fullName: string;
	/** How the first name's ending reads, so a later gender roll under a locked name can stay consistent. */
	nameEnding: NameGender;
	gender: Gender;
	/** Day job -- prose for the sketch, and the signal `statblockSuggest.ts` matches on. */
	role: Role;
	/** How far above ordinary they are; sets the CR band a suggested stat block should sit in. */
	standing: Standing;
	coreTrait: Entry;
	quirk: Entry;
	motivationFear: Entry;
	build: string;
	hairFeature: HairEntry;
	notableFeature: Entry;
	quote: Entry;
	/** GM-only hook: what the players don't know about them yet. */
	secret: Entry;
}

function pick<T>(list: T[]): T {
	return list[Math.floor(Math.random() * list.length)];
}

/** Picks by relative weight; falls back to a flat pick if every weight is zero. */
function weighted<T>(list: T[], weight: (item: T) => number): T {
	const weights = list.map((item) => Math.max(0, weight(item)));
	const total = weights.reduce((a, b) => a + b, 0);
	if (total <= 0) return pick(list);
	let r = Math.random() * total;
	for (let i = 0; i < list.length; i++) {
		r -= weights[i];
		if (r < 0) return list[i];
	}
	return list[list.length - 1];
}

/** Each shared mood tag adds this much to an entry's base weight of 1 -- so one match is 3x as likely
 * as none, two matches 5x. Strong enough to read as intent, weak enough that off-mood rolls still happen. */
const MOOD_BIAS = 2;

function byMood(list: Entry[], mood: Set<Tag>): Entry {
	return weighted(list, (entry) => 1 + MOOD_BIAS * (entry.tags ?? []).filter((t) => mood.has(t)).length);
}

function moodOf(...sources: (Entry | Role)[]): Set<Tag> {
	return new Set(sources.flatMap((s) => s.tags ?? []));
}

function byId<T extends { id: string }>(list: T[], id: string | null | undefined): T | undefined {
	return id ? list.find((item) => item.id === id) : undefined;
}

/** Which parts of the sketch a reroll must leave alone. Keys match the card's own sections. */
export interface NpcLocks {
	name: boolean;
	gender: boolean;
	role: boolean;
	appearance: boolean;
	personality: boolean;
	quote: boolean;
	secret: boolean;
}

export const NO_LOCKS: NpcLocks = {
	name: false,
	gender: false,
	role: false,
	appearance: false,
	personality: false,
	quote: false,
	secret: false,
};

export const ALL_LOCKS: NpcLocks = {
	name: true,
	gender: true,
	role: true,
	appearance: true,
	personality: true,
	quote: true,
	secret: true,
};

export const LOCK_KEYS: (keyof NpcLocks)[] = ["name", "gender", "role", "appearance", "personality", "quote", "secret"];

export function anyLocked(locks: NpcLocks): boolean {
	return LOCK_KEYS.some((k) => locks[k]);
}

export function allLocked(locks: NpcLocks): boolean {
	return LOCK_KEYS.every((k) => locks[k]);
}

/** "Pick before rolling": each non-null field is set to that value instead of rolled. Ids, not objects,
 * so they survive being stored between modal openings. */
export interface NpcPins {
	flavor: string | null;
	role: string | null;
	standing: string | null;
	gender: Gender | null;
}

export const NO_PINS: NpcPins = { flavor: null, role: null, standing: null, gender: null };

export function anyPinned(pins: NpcPins): boolean {
	return pins.flavor !== null || pins.role !== null || pins.standing !== null || pins.gender !== null;
}

/** Whether this NPC's first name reads as fitting `gender`. */
export function nameFitsGender(npc: GeneratedNpc, gender: Gender): boolean {
	return gendersFor(npc.nameEnding).includes(gender);
}

function rollStanding(role: Role): Standing {
	const weights = role.standingWeights ?? DEFAULT_STANDING_WEIGHTS;
	return weighted(STANDINGS, (s) => weights[STANDINGS.indexOf(s)] ?? 0);
}

function rollFlavor(role: Role): NameFlavor {
	return weighted(NAME_FLAVORS, (f) => f.weight * (role.flavorBias?.[f.id] ?? 1));
}

function rollFirstName(flavor: NameFlavor, gender: Gender): { firstName: string; nameEnding: NameGender } {
	// Flatten before picking, so a class with more endings is proportionally likelier -- picking the
	// class first would make a flavor's three neutral endings as common as its ten masculine ones.
	const endings = endingsFor(gender).flatMap((g) => flavor.firstEnds[g].map((text) => ({ text, g })));
	const ending = pick(endings);
	return { firstName: pick(flavor.firstStarts) + ending.text, nameEnding: ending.g };
}

/** Rolls a fresh NPC. With `previous` and `locks`, every locked section is carried over unchanged
 * instead of rolled — `generateNpc()` with no arguments is still a clean roll of everything. */
export function generateNpc(
	previous?: GeneratedNpc | null,
	locks: NpcLocks = NO_LOCKS,
	pins: NpcPins = NO_PINS
): GeneratedNpc {
	const prev = previous ?? null;
	const keep = (k: keyof NpcLocks): boolean => prev !== null && locks[k];

	// Role first: it colours everything after it.
	const role = keep("role") ? prev!.role : byId(ROLES, pins.role) ?? pick(ROLES);
	const standing = keep("role") ? prev!.standing : byId(STANDINGS, pins.standing) ?? rollStanding(role);

	// Gender, constrained by whatever kept parts already imply about it.
	let gender: Gender;
	if (keep("gender")) gender = prev!.gender;
	else if (pins.gender) gender = pins.gender;
	else {
		let allowed: Gender[] = ["male", "female", "other"];
		if (keep("name")) allowed = allowed.filter((g) => gendersFor(prev!.nameEnding).includes(g));
		if (keep("appearance") && prev!.hairFeature.beard) allowed = allowed.filter((g) => g !== "female");
		gender = rollGender(allowed);
	}

	let flavor: NameFlavor, firstName: string, surname: string, nameEnding: NameGender;
	if (keep("name")) {
		({ flavor, firstName, surname, nameEnding } = prev!);
	} else {
		flavor = byId(NAME_FLAVORS, pins.flavor) ?? rollFlavor(role);
		({ firstName, nameEnding } = rollFirstName(flavor, gender));
		surname = pick(flavor.surnames);
	}

	const roleMood = moodOf(role);
	let coreTrait: Entry, quirk: Entry, motivationFear: Entry;
	if (keep("personality")) {
		({ coreTrait, quirk, motivationFear } = prev!);
	} else {
		coreTrait = byMood(CORE_TRAITS, roleMood);
		quirk = byMood(QUIRKS, roleMood);
		motivationFear = byMood(MOTIVATIONS_FEARS, roleMood);
	}

	let build: string, hairFeature: HairEntry, notableFeature: Entry;
	if (keep("appearance")) {
		({ build, hairFeature, notableFeature } = prev!);
	} else {
		build = pick(BUILDS);
		hairFeature = pick(gender === "female" ? HAIR_FEATURES.filter((h) => !h.beard) : HAIR_FEATURES);
		notableFeature = byMood(NOTABLE_FEATURES, roleMood);
	}

	// Quote and secret read the whole person, not just the job.
	const fullMood = moodOf(role, coreTrait, quirk, motivationFear);
	const quote = keep("quote") ? prev!.quote : byMood(QUOTES, fullMood);
	const secret = keep("secret") ? prev!.secret : byMood(SECRETS, fullMood);

	return {
		flavor,
		firstName,
		surname,
		fullName: `${firstName} ${surname}`,
		nameEnding,
		gender,
		role,
		standing,
		coreTrait,
		quirk,
		motivationFear,
		build,
		hairFeature,
		notableFeature,
		quote,
		secret,
	};
}

export function roleComposite(npc: GeneratedNpc): string {
	return `${capitalize(npc.role.label)} — ${npc.standing.label}.`;
}

export function personalityComposite(npc: GeneratedNpc): string {
	const trait = resolveGendered(npc.coreTrait.text, npc.gender);
	return `${capitalize(trait)}. ${capitalize(npc.quirk.text)}. ${capitalize(npc.motivationFear.text)}.`;
}

export function appearanceComposite(npc: GeneratedNpc): string {
	return `${capitalize(npc.build)}, with ${npc.hairFeature.text}. Notable: ${npc.notableFeature.text}.`;
}

/** Secrets are written as a verb phrase ("keeps a second family…"), so they read as a sentence about
 * the NPC by name. */
export function secretComposite(npc: GeneratedNpc): string {
	return `${npc.firstName} ${npc.secret.text}.`;
}

function capitalize(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}
