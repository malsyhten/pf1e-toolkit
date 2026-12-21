/**
 * feature.ts
 *
 * Party HUD feature: the watched-folder ingest, the `pf1e-party` / `pf1e-sheet`
 * processors, and the HP-override controller.
 *
 * This is pf1e-party-hud's plugin class (phase 2 of the merge, 2026-09-11),
 * turned from "a plugin" into "a feature the toolkit registers". The scanning
 * and event wiring are that class's own; what changed is where settings and
 * persistence come from — the toolkit's single settings document instead of
 * this plugin's own `data.json`.
 *
 * The store and controller are exposed on the returned object because the
 * encounter feature reads PCs through them. Before the merge that was a
 * `app.plugins.plugins["pf1e-party-hud"]` reach-in with hand-mirrored types;
 * phase 3 replaces it with a direct reference to this.
 */
import { MarkdownPostProcessorContext, Notice, Plugin, TFile, TFolder } from "obsidian";
import { CharacterStore } from "./characterStore";
import { HpOverrideController } from "./hpOverride";
import { parseBlockConfig, renderPartyHud } from "./partyHud";
import { parseSheetConfig, renderCharacterSheet } from "./characterSheet";

export interface PartyFeatureDeps {
	getWatchFolder(): string;
	getHpOverride(name: string): number | null;
	setHpOverride(name: string, value: number): void;
}

export class PartyFeature {
	readonly store = new CharacterStore();
	readonly hpController: HpOverrideController;
	private plugin: Plugin;
	private deps: PartyFeatureDeps;

	constructor(plugin: Plugin, deps: PartyFeatureDeps) {
		this.plugin = plugin;
		this.deps = deps;
		this.hpController = {
			get: (name) => this.deps.getHpOverride(name),
			set: (name, value) => this.deps.setHpOverride(name, value),
		};
	}

	register(): void {
		// Initial scan once the vault index is ready.
		this.plugin.app.workspace.onLayoutReady(() => void this.scanWatchedFolder());

		// Keep the cache in sync as HeroLab re-exports files into the watched folder.
		this.plugin.registerEvent(this.plugin.app.vault.on("create", (f) => void this.maybeIngest(f)));
		this.plugin.registerEvent(this.plugin.app.vault.on("modify", (f) => void this.maybeIngest(f)));
		this.plugin.registerEvent(this.plugin.app.vault.on("delete", (f) => this.maybeRemove(f)));
		this.plugin.registerEvent(
			this.plugin.app.vault.on("rename", (f, oldPath) => {
				this.maybeRemove({ path: oldPath });
				void this.maybeIngest(f);
			})
		);

		this.plugin.registerMarkdownCodeBlockProcessor("pf1e-party", (source, el, _ctx: MarkdownPostProcessorContext) => {
			const config = parseBlockConfig(source);
			const render = () => renderPartyHud(el, this.store.getAllCharacters(), config, this.hpController);
			render();
			const unsubscribe = this.store.onChange(render);
			// Clean up the subscription when Obsidian tears down this block's DOM.
			this.plugin.register(unsubscribe);
		});

		this.plugin.registerMarkdownCodeBlockProcessor("pf1e-sheet", (source, el, _ctx: MarkdownPostProcessorContext) => {
			const config = parseSheetConfig(source);
			const render = () => renderCharacterSheet(el, this.store.getAllCharacters(), config, this.hpController);
			render();
			const unsubscribe = this.store.onChange(render);
			this.plugin.register(unsubscribe);
		});
	}

	private isWatched(path: string): boolean {
		const folder = this.deps.getWatchFolder().replace(/\/+$/, "");
		if (!folder) return path.endsWith(".txt");
		return path.startsWith(folder + "/") && path.endsWith(".txt");
	}

	private async maybeIngest(file: TFile | { path: string }): Promise<void> {
		if (!("extension" in file) || !this.isWatched(file.path)) return;
		try {
			const text = await this.plugin.app.vault.cachedRead(file as TFile);
			this.store.updateFile(file.path, text);
		} catch {
			new Notice(`PF1e Toolkit: failed to read ${file.path}`);
		}
	}

	private maybeRemove(file: { path: string }): void {
		if (!this.isWatched(file.path)) return;
		this.store.removeFile(file.path);
	}

	/** Re-reads the whole watched folder. Called at startup and whenever the folder setting changes. */
	async scanWatchedFolder(): Promise<void> {
		const folder = this.plugin.app.vault.getAbstractFileByPath(this.deps.getWatchFolder());
		if (!(folder instanceof TFolder)) return;
		const walk = async (f: TFolder) => {
			for (const child of f.children) {
				if (child instanceof TFolder) await walk(child);
				else if (child instanceof TFile && child.extension === "txt") await this.maybeIngest(child);
			}
		};
		await walk(folder);
	}
}

export function registerPartyFeature(plugin: Plugin, deps: PartyFeatureDeps): PartyFeature {
	const feature = new PartyFeature(plugin, deps);
	feature.register();
	return feature;
}
