/**
 * combatant.ts
 *
 * Builds the unified PC+monster combatant list for one `​```encounter`
 * block. PCs come from the party feature's live `CharacterStore`; monsters
 * from `StatblockIndex`.
 *
 * Until phase 3 (2026-09-11) the PC types here were a hand-written structural
 * mirror of pf1e-party-hud's `CharacterStats`/`HpOverrideController`, because
 * that plugin was a separate bundle this one couldn't import from. They are
 * now the real types, imported directly — if the party parser gains a field,
 * this sees it.
 */
import { CharacterStats } from "../shared/heroLab";
import { HpOverrideController } from "../party/hpOverride";
import { EncounterConfig, MonsterEntry } from "./encounterConfig";
import { StatblockIndex } from "../shared/statblockIndex";
import { ParsedWeapon } from "./weaponAttack";

export type CombatantKind = "pc" | "monster";

export interface Combatant {
	id: string;
	kind: CombatantKind;
	name: string;
	maxHp: number | null;
	ac: number | null;
	touch: number | null;
	flatFooted: number | null;
	cmd: string | null;
	/** Initiative modifier, for the "Roll Initiative" convenience button. */
	initMod: number | null;
	/** Character level (PCs) or CR (monsters), for the XP budget calc / display. */
	level: number | null;
	cr: string | null;
	xp: number | null;
	unresolved: boolean;
	/** Monsters only, when resolved — save modifiers, for the clickable Fort/Ref/Will roll buttons.
	 * PCs are null here; pf1e-party-hud's own PC save data isn't wired into this plugin. */
	fort: number | null;
	ref: number | null;
	will: number | null;
	/** Monsters only, when resolved — every weapon parsed out of `melee`/`ranged`, for the clickable
	 * attack-roll buttons. PCs are null — pf1e-party-hud's own weapon data isn't wired into this plugin. */
	attacks: ParsedWeapon[] | null;
	/** Monsters only, when resolved — the source fence body, for the "full stat block" toggle. */
	statblockRaw: string | null;
	/** Monsters only, when resolved — which fence `statblockRaw` came from, so it gets re-embedded with
	 * the matching fence type (pf1e-statblock registers a separate processor for each). Null for PCs
	 * and unresolved monsters, where `statblockRaw` is also null. */
	statblockFormat: "yaml" | "herolab" | null;
}

/** What the encounter needs from the party feature: the live roster and the HP-override store that
 * `pf1e-party`/`pf1e-sheet` blocks write through, so an HP edit here shows up there and vice versa. */
export interface PartyApi {
	store: { getAllCharacters(): CharacterStats[] };
	hpController: HpOverrideController;
}

/** Sum of every integer outside parenthetical groups, e.g. "occultist (haunt collector) 4" -> 4. */
export function parseCharacterLevel(descriptor: string | null): number {
	if (!descriptor) return 1;
	const withoutParens = descriptor.replace(/\([^)]*\)/g, " ");
	const nums = withoutParens.match(/\d+/g);
	if (!nums) return 1;
	const total = nums.reduce((sum, n) => sum + parseInt(n, 10), 0);
	return total > 0 ? total : 1;
}

function parseModifier(mod: string | null): number | null {
	if (!mod) return null;
	const n = parseInt(mod, 10);
	return Number.isFinite(n) ? n : null;
}

function pcCombatants(config: EncounterConfig, party: PartyApi | null): Combatant[] {
	if (!party) return [];
	let characters = party.store.getAllCharacters();
	if (config.party) {
		const wanted = config.party.map((s) => s.toLowerCase());
		characters = characters.filter((c) => wanted.some((w) => c.name.toLowerCase().includes(w)));
	}
	return characters.map((c) => ({
		id: `pc:${c.name}`,
		kind: "pc" as const,
		name: c.name,
		maxHp: c.hpMax,
		ac: c.ac,
		touch: c.touch,
		flatFooted: c.flatFooted,
		cmd: c.cmd,
		initMod: parseModifier(c.initiative),
		level: parseCharacterLevel(c.descriptor),
		cr: null,
		xp: null,
		unresolved: false,
		statblockRaw: null,
		statblockFormat: null,
		fort: null,
		ref: null,
		will: null,
		attacks: null,
	}));
}

/** `idPrefix` keeps config-defined monsters and runtime-added ones (see `extraMonsters` in combatState.ts) from
 * colliding on id even at the same list position — "Add Enemy" doesn't touch the note, so both lists coexist. */
function monsterCombatants(entries: MonsterEntry[], index: StatblockIndex, idPrefix: string): Combatant[] {
	const out: Combatant[] = [];
	entries.forEach((entry, entryIndex) => {
		const stats = index.findByName(entry.name);
		for (let copy = 0; copy < entry.count; copy++) {
			const id = `${idPrefix}:${entryIndex}-${copy}`;
			const label = entry.count > 1 ? `${entry.name} ${copy + 1}` : entry.name;
			if (!stats) {
				out.push({
					id, kind: "monster", name: label, maxHp: null, ac: null, touch: null,
					flatFooted: null, cmd: null, initMod: null, level: null, cr: null, xp: null, unresolved: true,
					statblockRaw: null, statblockFormat: null, fort: null, ref: null, will: null, attacks: null,
				});
				continue;
			}
			out.push({
				id,
				kind: "monster",
				name: label,
				maxHp: stats.hp,
				ac: stats.ac,
				touch: stats.touch,
				flatFooted: stats.flatFooted,
				cmd: stats.cmd,
				initMod: stats.init,
				level: null,
				cr: stats.cr,
				xp: stats.xp,
				unresolved: false,
				statblockRaw: stats.raw,
				statblockFormat: stats.format,
				fort: stats.fort,
				ref: stats.ref,
				will: stats.will,
				attacks: stats.attacks,
			});
		}
	});
	return out;
}

export function buildCombatants(
	config: EncounterConfig,
	party: PartyApi | null,
	statblocks: StatblockIndex,
	extraMonsters: MonsterEntry[]
): Combatant[] {
	return [
		...pcCombatants(config, party),
		...monsterCombatants(config.monsters, statblocks, "monster"),
		...monsterCombatants(extraMonsters, statblocks, "extra"),
	];
}
