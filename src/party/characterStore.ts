/**
 * characterStore.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-party-hud plugin (phase 2 of the
 * merge), unchanged apart from import paths.
 */
import { CharacterStats, parseHeroLabFile } from "../shared/heroLab";

type Listener = () => void;

/**
 * Holds the latest parsed stats for every HeroLab .txt file in the watched
 * folder, keyed by file path. Emits a change event whenever a file is
 * added, updated, removed, or fails to parse, so any open HUD code blocks
 * can re-render.
 */
export class CharacterStore {
	private byPath: Map<string, CharacterStats[]> = new Map();
	private errors: Map<string, string> = new Map();
	private listeners: Set<Listener> = new Set();

	onChange(listener: Listener): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private emit() {
		for (const l of this.listeners) l();
	}

	updateFile(path: string, rawText: string) {
		try {
			const parsed = parseHeroLabFile(rawText, path);
			this.byPath.set(path, parsed);
			this.errors.delete(path);
		} catch (e) {
			this.errors.set(path, e instanceof Error ? e.message : String(e));
		}
		this.emit();
	}

	removeFile(path: string) {
		this.byPath.delete(path);
		this.errors.delete(path);
		this.emit();
	}

	/** Flattened list of every top-level character (companions stay nested) across all files. */
	getAllCharacters(): CharacterStats[] {
		const all: CharacterStats[] = [];
		for (const list of this.byPath.values()) all.push(...list);
		return all;
	}

	getErrors(): { path: string; message: string }[] {
		return Array.from(this.errors.entries()).map(([path, message]) => ({ path, message }));
	}
}
