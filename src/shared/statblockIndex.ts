/**
 * statblockIndex.ts
 *
 * One vault-wide index of every stat block, serving both features that need
 * one: the encounter tracker resolves a monster by name out of it, and the NPC
 * generator scores its entries to suggest an existing stat block.
 *
 * Before phase 4 (2026-09-12) there were two indexes over the same 3,700
 * blocks — pf1e-encounter's (eager, per-file, refreshed on vault events) and
 * pf1e-gm-screen's (lazy, whole-vault, rebuilt after any change). Each parsed
 * every fence separately. This keeps the encounter one's shape, because a
 * tracker must be correct the moment a note is edited, and hangs the
 * suggestion fields off the same parse.
 */
import { App, TFile } from "obsidian";
import { parseYamlStatblockRecord } from "../statblock/parse/yaml-statblock";
import {
	extractHeroLabFences,
	extractStatblockFences,
	MonsterStats,
	parseHeroLabStatblocks,
	parseMonsterYaml,
} from "../encounter/monsterStats";

/** What the NPC generator scores against. Kept flat and string-ish on purpose — the matching is
 * keyword-and-band, not structural. */
export interface StatblockEntry {
	name: string;
	/** As printed ("1/2", "7"), for display. */
	cr: string | null;
	/** `cr` as a number for band comparisons; null when absent or unparseable. */
	crValue: number | null;
	/** The `class:` line ("commoner 4", "rogue 6, sorcerer 5"), if any. */
	cls: string | null;
	race: string | null;
	/** The `source:` line ("NPC Codex", "Pathfinder RPG Bestiary") — the strongest signal for
	 * "generic person you can drop into a town" vs. "monster". */
	source: string | null;
	/** Vault path of the note the block lives in. */
	path: string;
}

export interface IndexedBlock {
	stats: MonsterStats;
	entry: StatblockEntry;
}

type Listener = () => void;

/** "1/2" -> 0.5, "7" -> 7, anything else -> null. */
export function parseCr(cr: string | null | undefined): number | null {
	if (!cr) return null;
	const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(cr.trim());
	if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);
	const n = Number.parseFloat(cr.trim());
	return Number.isFinite(n) ? n : null;
}

function asString(input: unknown): string | null {
	if (input === undefined || input === null) return null;
	const str = String(input).trim();
	return str ? str : null;
}

/** Suggestion metadata that `MonsterStats` doesn't carry. Read off the same record the stats came
 * from, so a block is parsed once however many features ask about it. */
function entryFor(stats: MonsterStats, record: Record<string, unknown> | undefined): StatblockEntry {
	// Hand-authored blocks sometimes write `cr:` where the SRD import writes `Monster_CR:`.
	const crRaw = stats.cr ?? asString(record?.cr);
	return {
		name: stats.name,
		cr: crRaw,
		crValue: parseCr(crRaw),
		cls: asString(record?.class),
		race: asString(record?.race),
		source: asString(record?.source),
		path: stats.sourceFile,
	};
}

/** Every stat block in one note's markdown, parsed once for both consumers. Pure, so the same code
 * path the plugin runs can be exercised directly against the vault in a test harness. */
export function indexBlocks(text: string, path: string): IndexedBlock[] {
	const blocks: IndexedBlock[] = [];
	for (const fence of extractStatblockFences(text)) {
		const stats = parseMonsterYaml(fence, path);
		if (!stats) continue;
		blocks.push({ stats, entry: entryFor(stats, parseYamlStatblockRecord(fence)) });
	}
	for (const fence of extractHeroLabFences(text)) {
		for (const stats of parseHeroLabStatblocks(fence, path)) {
			blocks.push({ stats, entry: entryFor(stats, undefined) });
		}
	}
	return blocks;
}

export class StatblockIndex {
	private app: App;
	/** file path -> every stat block found in that file */
	private byFile: Map<string, IndexedBlock[]> = new Map();
	private listeners: Set<Listener> = new Set();

	constructor(app: App) {
		this.app = app;
	}

	onChange(listener: Listener): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private emit() {
		for (const l of this.listeners) l();
	}

	async scanVault(): Promise<void> {
		for (const file of this.app.vault.getMarkdownFiles()) {
			await this.ingestFile(file, true);
		}
		this.emit();
	}

	async ingestFile(file: TFile, silent = false): Promise<void> {
		try {
			const text = await this.app.vault.cachedRead(file);
			const blocks = indexBlocks(text, file.path);
			if (blocks.length > 0) this.byFile.set(file.path, blocks);
			else this.byFile.delete(file.path);
		} catch {
			this.byFile.delete(file.path);
		}
		if (!silent) this.emit();
	}

	removeFile(path: string, silent = false): void {
		this.byFile.delete(path);
		if (!silent) this.emit();
	}

	/** First vault-order match wins if the same name is defined in more than one file. */
	findByName(name: string): MonsterStats | null {
		const target = name.trim().toLowerCase();
		for (const list of this.byFile.values()) {
			const hit = list.find((b) => b.stats.name.trim().toLowerCase() === target);
			if (hit) return hit.stats;
		}
		return null;
	}

	/** Every indexed block, for the NPC generator's suggestions. */
	allEntries(): StatblockEntry[] {
		const out: StatblockEntry[] = [];
		for (const list of this.byFile.values()) for (const b of list) out.push(b.entry);
		return out;
	}
}
