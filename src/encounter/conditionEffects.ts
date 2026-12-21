/**
 * conditionEffects.ts
 *
 * Numeric mechanical effects for the condition names in conditions.ts,
 * for the PF1e conditions. Numbers only, no rules text. Covers every *flat, unconditional*
 * number a condition imposes (AC, attack, damage, saves, skills, ability
 * checks, initiative, Str/Dex penalties) — GM aid, not a strict rules
 * engine: same-named-condition stacking is summed rather than validated
 * against PF1e's bonus-type stacking rules, and effects that are scoped to
 * specific circumstances (e.g. Blinded's skill penalty only applying to
 * Str/Dex-based checks, Prone's AC penalty only applying against melee)
 * are left as `note` text rather than folded into the flat totals below,
 * since collapsing them to a single number would misstate the rule.
 */

export interface ConditionEffect {
	/** Flat penalty to AC (and touch AC) — armor/natural bonuses aren't affected, so this is safe to apply directly to a stated AC number. */
	ac?: number;
	/** Effective AC/touch drop to their flat-footed value before `ac` above is applied — flat-footed AC is defined as "AC without Dex/dodge", so this is exact, not approximate. */
	loseDexToAC?: boolean;
	attack?: number;
	damage?: number;
	saves?: number;
	skills?: number;
	abilityChecks?: number;
	initiative?: number;
	strPenalty?: number;
	dexPenalty?: number;
	/** Anything not captured by the numeric fields above — numbers that only apply in some situations, shown to the GM as written. */
	note?: string;
}

export const CONDITION_EFFECTS: Record<string, ConditionEffect> = {
	Blinded: { ac: -2, loseDexToAC: true, note: "-4 Str/Dex skills, -4 opposed Perception, 50% miss chance" },
	Dazzled: { attack: -1, note: "-1 sight Perception" },
	Deafened: { initiative: -4, note: "-4 opposed Perception, 20% verbal spell failure" },
	Entangled: { attack: -2, dexPenalty: -4, note: "speed ×1/2, Concentration DC 15 + spell level" },
	Exhausted: { strPenalty: -6, dexPenalty: -6, note: "speed ×1/2" },
	Fascinated: { skills: -4, note: "-4 is for reactive skill checks only" },
	Fatigued: { strPenalty: -2, dexPenalty: -2 },
	"Flat-Footed": { loseDexToAC: true },
	Frightened: { attack: -2, saves: -2, skills: -2, abilityChecks: -2 },
	Grappled: { attack: -2, dexPenalty: -4, note: "-2 CMB except grapple/escape, Concentration DC 10 + CMB + spell level" },
	Panicked: { saves: -2, skills: -2, abilityChecks: -2 },
	Paralyzed: { loseDexToAC: true, note: "Str/Dex 0, melee vs you +4" },
	Pinned: { ac: -4, loseDexToAC: true, note: "Concentration DC 10 + CMB + spell level" },
	Prone: { attack: -4, note: "-4 is for own melee attacks, -4 AC vs melee, +4 AC vs ranged" },
	Shaken: { attack: -2, saves: -2, skills: -2, abilityChecks: -2 },
	Sickened: { attack: -2, damage: -2, saves: -2, skills: -2, abilityChecks: -2 },
	Stunned: { ac: -2, loseDexToAC: true },
	Unconscious: { loseDexToAC: true },
};

export interface AggregatedEffect {
	ac: number;
	loseDexToAC: boolean;
	attack: number;
	damage: number;
	saves: number;
	skills: number;
	abilityChecks: number;
	initiative: number;
	strPenalty: number;
	dexPenalty: number;
	notes: string[];
}

/** Sums the flat numeric fields across every named condition currently active (order-independent). */
export function aggregateConditionEffects(conditionNames: string[]): AggregatedEffect {
	const out: AggregatedEffect = {
		ac: 0,
		loseDexToAC: false,
		attack: 0,
		damage: 0,
		saves: 0,
		skills: 0,
		abilityChecks: 0,
		initiative: 0,
		strPenalty: 0,
		dexPenalty: 0,
		notes: [],
	};
	for (const name of conditionNames) {
		const effect = CONDITION_EFFECTS[name];
		if (!effect) continue;
		out.ac += effect.ac ?? 0;
		out.loseDexToAC = out.loseDexToAC || (effect.loseDexToAC ?? false);
		out.attack += effect.attack ?? 0;
		out.damage += effect.damage ?? 0;
		out.saves += effect.saves ?? 0;
		out.skills += effect.skills ?? 0;
		out.abilityChecks += effect.abilityChecks ?? 0;
		out.initiative += effect.initiative ?? 0;
		out.strPenalty += effect.strPenalty ?? 0;
		out.dexPenalty += effect.dexPenalty ?? 0;
		if (effect.note) out.notes.push(`${name}: ${effect.note}`);
	}
	return out;
}

export interface EffectiveDefense {
	ac: number | null;
	touch: number | null;
	flatFooted: number | null;
}

/**
 * Applies an aggregated effect to a combatant's base AC/touch/flat-footed.
 * Flat-footed AC is, by definition, AC with Dex and dodge bonuses removed —
 * so "loses Dex to AC" is modeled as dropping to that same baseline before
 * flat penalties are applied, rather than guessing at the Dex modifier.
 */
export function applyEffectToDefense(
	ac: number | null,
	touch: number | null,
	flatFooted: number | null,
	effect: AggregatedEffect
): EffectiveDefense {
	if (ac === null || touch === null || flatFooted === null) return { ac, touch, flatFooted };
	const dexAndDodge = ac - flatFooted;
	const effectiveAc = (effect.loseDexToAC ? flatFooted : ac) + effect.ac;
	const effectiveTouch = (effect.loseDexToAC ? touch - dexAndDodge : touch) + effect.ac;
	const effectiveFlatFooted = flatFooted + effect.ac;
	return { ac: effectiveAc, touch: effectiveTouch, flatFooted: effectiveFlatFooted };
}
