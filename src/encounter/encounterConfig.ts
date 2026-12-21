/**
 * encounterConfig.ts
 *
 * Parses a `​```encounter` code block's own YAML (plain, valid YAML — unlike
 * the bestiary dialect in monsterYaml.ts, there's no need to accept
 * unquoted stat-line text here since the GM is writing short, simple values).
 */
import { load } from "js-yaml";

export interface MonsterEntry {
	name: string;
	count: number;
}

export interface EncounterConfig {
	name: string;
	/** Character names to include, matched against pf1e-party-hud's roster. Omit = everyone. */
	party: string[] | null;
	monsters: MonsterEntry[];
}

export function parseEncounterConfig(source: string): EncounterConfig {
	let data: unknown;
	try {
		data = load(source);
	} catch {
		data = null;
	}
	const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

	const name = typeof d.name === "string" && d.name.trim() ? d.name.trim() : "Encounter";

	let party: string[] | null = null;
	if (Array.isArray(d.party)) {
		party = d.party.map((v) => String(v)).filter((v) => v.trim() !== "");
	}

	const monsters: MonsterEntry[] = [];
	if (Array.isArray(d.monsters)) {
		for (const raw of d.monsters) {
			if (typeof raw === "string") {
				monsters.push({ name: raw, count: 1 });
			} else if (raw && typeof raw === "object") {
				const m = raw as Record<string, unknown>;
				const mName = typeof m.name === "string" ? m.name.trim() : "";
				if (!mName) continue;
				const count = typeof m.count === "number" && m.count > 0 ? Math.floor(m.count) : 1;
				monsters.push({ name: mName, count });
			}
		}
	}

	return { name, party, monsters };
}
