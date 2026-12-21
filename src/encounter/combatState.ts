/**
 * combatState.ts
 *
 * Per-encounter-block persisted state (round/turn/monster HP/initiative/
 * conditions) plus the pure functions that mutate it. PC current HP is
 * *not* stored here — it lives in pf1e-party-hud's own HpOverrideController
 * so edits made from an encounter block stay in sync with any open
 * `​```pf1e-party` HUD elsewhere in the vault.
 */
import { Combatant, PartyApi } from "./combatant";
import { MonsterEntry } from "./encounterConfig";

export interface ConditionEntry {
	name: string;
	/** null = indefinite, cleared manually. */
	roundsLeft: number | null;
}

export interface InitiativeRoll {
	d20: number;
	mod: number;
}

export interface CombatantState {
	/** Monsters only. */
	currentHp: number | null;
	initiative: number | null;
	/** Set only by `rollMissingInitiative`, cleared by a manual edit via `setInitiative` — so a typed-in value never
	 * shows a stale/fabricated breakdown it wasn't actually rolled with. */
	initiativeRoll: InitiativeRoll | null;
	conditions: ConditionEntry[];
	/** Fled/died — excluded from initiative order and turn advancement, but not deleted. */
	removed: boolean;
	/** Monsters only — masks the name as "Enemy N" in Discord initiative posts until revealed. */
	nameHidden: boolean;
}

export interface EncounterState {
	round: number;
	turnIndex: number;
	combatants: Record<string, CombatantState>;
	/** Monsters added at the table via the "Add Enemy" button — kept in session state, not written back into the
	 * ```encounter``` block's own YAML, same reasoning as HP/conditions: the block is the encounter's design, this
	 * is the session. Combined with `config.monsters` in `buildCombatants` (see combatant.ts). */
	extraMonsters: MonsterEntry[];
}

export function emptyState(): EncounterState {
	return { round: 1, turnIndex: 0, combatants: {}, extraMonsters: [] };
}

export function addExtraMonster(state: EncounterState, name: string, count: number): void {
	const trimmed = name.trim();
	if (!trimmed) return;
	state.extraMonsters.push({ name: trimmed, count: Math.max(1, Math.floor(count) || 1) });
}

/**
 * Permanently deletes one "Add Enemy" combatant (id like `extra:<entryIndex>-<copyIndex>`), unlike `setRemoved`
 * which only hides it in the Removed list. Only valid for extraMonsters-sourced ids — config-defined monsters
 * (from the block's own `monsters:` list) can't be deleted this way since they'd just reappear on the next
 * reconcile; there's no id-level identity to delete when count > 1, so this drops the whole entry if it's down
 * to its last copy, otherwise just decrements count (the remaining copies renumber, same as everywhere else
 * copies of one entry are treated as interchangeable).
 */
export function deleteExtraMonster(state: EncounterState, id: string): void {
	const match = /^extra:(\d+)-\d+$/.exec(id);
	if (!match) return;
	const entryIndex = parseInt(match[1], 10);
	const entry = state.extraMonsters[entryIndex];
	if (!entry) return;
	if (entry.count <= 1) {
		state.extraMonsters.splice(entryIndex, 1);
	} else {
		entry.count -= 1;
	}
	delete state.combatants[id];
}

function emptyCombatantState(): CombatantState {
	return { currentHp: null, initiative: null, initiativeRoll: null, conditions: [], removed: false, nameHidden: false };
}

export function setRemoved(state: EncounterState, id: string, removed: boolean): void {
	if (!state.combatants[id]) state.combatants[id] = emptyCombatantState();
	state.combatants[id].removed = removed;
}

export function setNameHidden(state: EncounterState, id: string, hidden: boolean): void {
	if (!state.combatants[id]) state.combatants[id] = emptyCombatantState();
	state.combatants[id].nameHidden = hidden;
}

/** Drop stale ids, add missing ones, clamp turnIndex — call after every re-render. */
export function reconcile(state: EncounterState, combatants: Combatant[]): EncounterState {
	const combatantStates: Record<string, CombatantState> = {};
	for (const c of combatants) {
		combatantStates[c.id] = state.combatants[c.id] ?? emptyCombatantState();
	}
	const turnIndex = combatants.length > 0 ? Math.min(state.turnIndex, combatants.length - 1) : 0;
	return { round: state.round, turnIndex, combatants: combatantStates, extraMonsters: state.extraMonsters ?? [] };
}

export function hpStatus(current: number, max: number): { label: string; cls: string } {
	if (current <= 0) return { label: "Down", cls: "is-down" };
	const pct = max > 0 ? current / max : 1;
	if (pct <= 0.25) return { label: "Critical", cls: "is-critical" };
	if (pct <= 0.5) return { label: "Bloodied", cls: "is-bloodied" };
	return { label: "Healthy", cls: "is-healthy" };
}

export function getCurrentHp(state: EncounterState, c: Combatant, party: PartyApi | null): number | null {
	if (c.kind === "pc") {
		const override = party?.hpController.get(c.name) ?? null;
		return override !== null ? override : c.maxHp;
	}
	const stored = state.combatants[c.id]?.currentHp;
	return stored !== null && stored !== undefined ? stored : c.maxHp;
}

export function setCurrentHp(
	state: EncounterState,
	c: Combatant,
	party: PartyApi | null,
	value: number
): void {
	if (c.kind === "pc") {
		party?.hpController.set(c.name, value);
		return;
	}
	if (!state.combatants[c.id]) state.combatants[c.id] = emptyCombatantState();
	state.combatants[c.id].currentHp = value;
}

/** A manual edit always clears any stored roll breakdown — see `CombatantState.initiativeRoll`. */
export function setInitiative(state: EncounterState, id: string, value: number | null): void {
	if (!state.combatants[id]) state.combatants[id] = emptyCombatantState();
	state.combatants[id].initiative = value;
	state.combatants[id].initiativeRoll = null;
}

/** Rolls d20+mod for every combatant missing an initiative value and an initMod to roll with. */
export function rollMissingInitiative(state: EncounterState, combatants: Combatant[]): void {
	for (const c of combatants) {
		const existing = state.combatants[c.id]?.initiative;
		if (existing !== null && existing !== undefined) continue;
		if (c.initMod === null) continue;
		if (!state.combatants[c.id]) state.combatants[c.id] = emptyCombatantState();
		const d20 = Math.floor(Math.random() * 20) + 1;
		state.combatants[c.id].initiative = d20 + c.initMod;
		state.combatants[c.id].initiativeRoll = { d20, mod: c.initMod };
	}
}

/** Stable sort: highest initiative first, unset initiative sinks to the bottom in original order. */
export function sortedOrder(state: EncounterState, combatants: Combatant[]): Combatant[] {
	return combatants
		.map((c, idx) => ({ c, idx, init: state.combatants[c.id]?.initiative ?? null }))
		.sort((a, b) => {
			if (a.init === null && b.init === null) return a.idx - b.idx;
			if (a.init === null) return 1;
			if (b.init === null) return -1;
			if (b.init !== a.init) return b.init - a.init;
			return a.idx - b.idx;
		})
		.map((x) => x.c);
}

export interface TurnAdvanceResult {
	expired: string[];
}

/** Advances to the next combatant in `order`; on wraparound, bumps the round and ticks conditions. */
export function advanceTurn(state: EncounterState, order: Combatant[]): TurnAdvanceResult {
	if (order.length === 0) return { expired: [] };
	const wrapped = state.turnIndex + 1 >= order.length;
	state.turnIndex = wrapped ? 0 : state.turnIndex + 1;

	const expired: string[] = [];
	if (wrapped) {
		state.round += 1;
		for (const c of order) {
			const cs = state.combatants[c.id];
			if (!cs) continue;
			const remaining: ConditionEntry[] = [];
			for (const cond of cs.conditions) {
				if (cond.roundsLeft === null) {
					remaining.push(cond);
					continue;
				}
				const left = cond.roundsLeft - 1;
				if (left <= 0) expired.push(`${c.name}: ${cond.name}`);
				else remaining.push({ name: cond.name, roundsLeft: left });
			}
			cs.conditions = remaining;
		}
	}
	return { expired };
}

export function addCondition(state: EncounterState, id: string, name: string, roundsLeft: number | null): void {
	if (!state.combatants[id]) state.combatants[id] = emptyCombatantState();
	const cs = state.combatants[id];
	if (cs.conditions.some((c) => c.name === name)) return;
	cs.conditions.push({ name, roundsLeft });
}

export function removeCondition(state: EncounterState, id: string, name: string): void {
	const cs = state.combatants[id];
	if (!cs) return;
	cs.conditions = cs.conditions.filter((c) => c.name !== name);
}
