/**
 * feature.ts
 *
 * GM screen feature: the NPC sketch generator and the dice tray.
 *
 * This is pf1e-gm-screen's plugin class (phase 4 of the merge, 2026-09-12),
 * registered by the toolkit instead of standing alone. Two things changed
 * beyond ownership:
 *
 *   - stat-block suggestions read the shared index rather than building a
 *     second one of their own (that index also stopped being lazy, so the
 *     first roll of a session no longer waits on a vault scan);
 *   - dice-tray history and the NPC folder live in the toolkit's settings.
 */
import { Plugin, WorkspaceLeaf } from "obsidian";
import { StatblockIndex } from "../shared/statblockIndex";
import { DiceTrayView, DICE_VIEW_TYPE, HistoryEntry } from "./diceTrayView";
import { NpcGeneratorModal, NpcGeneratorModalDeps } from "./npcGeneratorModal";
import { NpcPins, NO_PINS } from "./npcGenerator";
import { suggestStatblocks } from "./statblockSuggest";

export interface GmFeatureDeps {
	/** The one vault index, owned by the encounter feature and shared with this one. */
	statblocks: StatblockIndex;
	getNpcFolder(): string;
	suggestionsEnabled(): boolean;
	getDiceHistory(): HistoryEntry[];
	setDiceHistory(history: HistoryEntry[]): void;
	getDiceHistoryLimit(): number;
}

export class GmFeature {
	private plugin: Plugin;
	private deps: GmFeatureDeps;
	/** The NPC pickers' last choices. Kept for the Obsidian session only -- a pinned style is an
	 * evening's prep decision, not a setting, and a forgotten one silently skewing next week's rolls
	 * would be worse than re-picking it. */
	private npcPins: NpcPins = { ...NO_PINS };

	constructor(plugin: Plugin, deps: GmFeatureDeps) {
		this.plugin = plugin;
		this.deps = deps;
	}

	register(): void {
		this.plugin.addRibbonIcon("dice", "Generate NPC sketch", () => this.openGenerator());
		this.plugin.addCommand({
			id: "generate-npc-sketch",
			name: "Generate NPC sketch",
			callback: () => this.openGenerator(),
		});

		this.plugin.registerView(
			DICE_VIEW_TYPE,
			(leaf) =>
				new DiceTrayView(leaf, {
					getHistory: () => this.deps.getDiceHistory(),
					setHistory: (history) => this.deps.setDiceHistory(history),
					getHistoryLimit: () => this.deps.getDiceHistoryLimit(),
				})
		);

		this.plugin.addRibbonIcon("dices", "Open dice tray", () => void this.openDiceTray());
		this.plugin.addCommand({
			id: "open-dice-tray",
			name: "Open dice tray",
			callback: () => void this.openDiceTray(),
		});
	}

	private openGenerator(): void {
		const deps: NpcGeneratorModalDeps = {
			getNpcFolder: () => this.deps.getNpcFolder(),
			getSuggestions: this.deps.suggestionsEnabled()
				? async (npc) => suggestStatblocks(this.deps.statblocks.allEntries(), npc.role, npc.standing)
				: null,
			getPins: () => this.npcPins,
			setPins: (pins) => {
				this.npcPins = { ...pins };
			},
		};
		new NpcGeneratorModal(this.plugin.app, deps).open();
	}

	/** Reveals the existing tray if one is already open, rather than stacking a second copy. */
	private async openDiceTray(): Promise<void> {
		const existing = this.plugin.app.workspace.getLeavesOfType(DICE_VIEW_TYPE);
		const leaf: WorkspaceLeaf | null = existing[0] ?? this.plugin.app.workspace.getRightLeaf(false);
		if (!leaf) return;
		if (!existing[0]) await leaf.setViewState({ type: DICE_VIEW_TYPE, active: true });
		await this.plugin.app.workspace.revealLeaf(leaf);
	}
}

export function registerGmFeature(plugin: Plugin, deps: GmFeatureDeps): GmFeature {
	const feature = new GmFeature(plugin, deps);
	feature.register();
	return feature;
}
