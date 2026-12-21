/**
 * feature.ts
 *
 * Encounter tracker feature: the vault-wide stat block index and the
 * ```encounter code-block processor.
 *
 * This is pf1e-encounter's plugin class (phase 3 of the merge, 2026-09-11)
 * with both of its cross-plugin bridges removed:
 *
 *   - PCs used to come from `app.plugins.plugins["pf1e-party-hud"]`, reached
 *     through Obsidian's plugin registry and typed by hand. They now come from
 *     the party feature directly, passed in as `deps.party`.
 *   - "Full stat block" used to render by *emitting markdown* — building a
 *     ```pf1e-sheet or ```statblock fence and handing it to MarkdownRenderer so
 *     another plugin's processor would catch it. It now calls those renderers.
 *
 * Discord posting and the OBS overlay moved to `src/shared/`; settings live in
 * the toolkit's single document.
 */
import { MarkdownPostProcessorContext, MarkdownRenderChild, Plugin, TFile } from "obsidian";
import { keepClicksInBlock } from "../shared/blockClicks";
import { PartyFeature } from "../party/feature";
import { renderCharacterSheet } from "../party/characterSheet";
import { renderStatBlockCard } from "../statblock/feature";
import { parseHeroLabText } from "../statblock/parse/herolab-txt";
import { parseYamlStatblockSource } from "../statblock/parse/yaml-statblock";
import { buildCombatants, Combatant } from "./combatant";
import { EncounterState, emptyState, reconcile } from "./combatState";
import { parseEncounterConfig } from "./encounterConfig";
import { renderEncounter } from "./encounterView";
import type { OverlayEvent } from "./overlayEvents";
import { StatblockIndex } from "../shared/statblockIndex";
import { DifficultyThresholds } from "./xpBudget";

export interface EncounterFeatureDeps {
	party: PartyFeature;
	getThresholds(): DifficultyThresholds;
	getEncounterState(key: string): EncounterState | undefined;
	setEncounterState(key: string, state: EncounterState): void;
	persist(): void;
	postToDiscord(message: string, what: string): void;
	emitOverlay(event: OverlayEvent): void;
}

export class EncounterFeature {
	readonly statblocks: StatblockIndex;
	private plugin: Plugin;
	private deps: EncounterFeatureDeps;

	constructor(plugin: Plugin, deps: EncounterFeatureDeps) {
		this.plugin = plugin;
		this.deps = deps;
		this.statblocks = new StatblockIndex(plugin.app);
	}

	register(): void {
		this.plugin.app.workspace.onLayoutReady(() => void this.statblocks.scanVault());
		this.plugin.registerEvent(this.plugin.app.vault.on("create", (f) => void this.maybeIngest(f)));
		this.plugin.registerEvent(this.plugin.app.vault.on("modify", (f) => void this.maybeIngest(f)));
		this.plugin.registerEvent(this.plugin.app.vault.on("delete", (f) => this.statblocks.removeFile(f.path)));
		this.plugin.registerEvent(
			this.plugin.app.vault.on("rename", (f, oldPath) => {
				this.statblocks.removeFile(oldPath, true);
				void this.maybeIngest(f);
			})
		);

		this.plugin.registerMarkdownCodeBlockProcessor("encounter", (source, el, ctx) => this.renderBlock(source, el, ctx));
	}

	private async maybeIngest(file: unknown): Promise<void> {
		if (!(file instanceof TFile) || file.extension !== "md") return;
		await this.statblocks.ingestFile(file);
	}

	private renderBlock(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
		const config = parseEncounterConfig(source);
		keepClicksInBlock(el);
		// Which rows are toggled open, and the live MarkdownRenderChild for each — both are pure view
		// state, not persisted. Every re-render tears down and rebuilds whichever details are expanded,
		// since `renderEncounter` empties `el` each time.
		const expanded = new Set<string>();
		const detailChildren = new Map<string, MarkdownRenderChild>();
		const conditionPickerOpen = new Set<string>();
		let addEnemyOpen = false;

		const clearDetailChildren = () => {
			for (const child of detailChildren.values()) child.unload();
			detailChildren.clear();
		};

		/** Renders a combatant's full card straight from the feature that owns that rendering — a PC
		 * through the party sheet renderer, a monster through the stat block card. Before phase 3 this
		 * built a markdown fence and hoped another plugin's processor would pick it up. */
		const renderDetail = (c: Combatant, container: HTMLElement) => {
			const child = new MarkdownRenderChild(container);
			detailChildren.set(c.id, child);
			ctx.addChild(child);

			if (c.kind === "pc") {
				renderCharacterSheet(
					container,
					this.deps.party.store.getAllCharacters(),
					// Same config the old ```pf1e-sheet fence produced: this one character, companions shown.
					{ character: c.name, showCompanions: true },
					this.deps.party.hpController
				);
				return;
			}
			if (c.statblockRaw === null) return;
			const statblocks =
				c.statblockFormat === "herolab"
					? parseHeroLabText(c.statblockRaw, { file: ctx.sourcePath })
					: [parseYamlStatblockSource(c.statblockRaw, { file: ctx.sourcePath })];
			for (const sb of statblocks) {
				if (!sb) continue;
				renderStatBlockCard(this.plugin.app, sb, container, ctx, {
					postSaveRoll: (message) => this.deps.postToDiscord(message, "save roll"),
					postAttackRoll: (message) => this.deps.postToDiscord(message, "attack roll"),
					emitOverlay: (event) => this.deps.emitOverlay(event),
				});
			}
		};

		const render = () => {
			clearDetailChildren();
			const info = ctx.getSectionInfo ? ctx.getSectionInfo(el) : null;
			const line = info ? info.lineStart : "?";
			const key = `${ctx.sourcePath}::${line}`;

			const party = { store: this.deps.party.store, hpController: this.deps.party.hpController };
			const priorState = this.deps.getEncounterState(key) ?? emptyState();
			const combatants = buildCombatants(config, party, this.statblocks, priorState.extraMonsters ?? []);
			const state = reconcile(priorState, combatants);
			this.deps.setEncounterState(key, state);

			renderEncounter(el, config, state, combatants, party, this.deps.getThresholds(), {
				mutate: (fn) => {
					fn(state);
					this.deps.persist();
					render();
				},
				isExpanded: (id) => expanded.has(id),
				toggleExpanded: (id) => {
					if (expanded.has(id)) expanded.delete(id);
					else expanded.add(id);
					render();
				},
				isConditionPickerOpen: (id) => conditionPickerOpen.has(id),
				toggleConditionPicker: (id) => {
					if (conditionPickerOpen.has(id)) conditionPickerOpen.delete(id);
					else conditionPickerOpen.add(id);
					render();
				},
				isAddEnemyOpen: () => addEnemyOpen,
				toggleAddEnemyOpen: () => {
					addEnemyOpen = !addEnemyOpen;
					render();
				},
				postToDiscord: (message) => this.deps.postToDiscord(message, "initiative order"),
				postSaveRoll: (message) => this.deps.postToDiscord(message, "save roll"),
				postAttackRoll: (message) => this.deps.postToDiscord(message, "attack roll"),
				emitOverlay: (event) => this.deps.emitOverlay(event),
				renderDetail,
			});
		};

		render();
		this.plugin.register(this.statblocks.onChange(render));
		// The roster changing (a re-exported HeroLab file) must re-render open encounters too.
		this.plugin.register(this.deps.party.store.onChange(render));
		this.plugin.register(clearDetailChildren);
	}
}

export function registerEncounterFeature(plugin: Plugin, deps: EncounterFeatureDeps): EncounterFeature {
	const feature = new EncounterFeature(plugin, deps);
	feature.register();
	return feature;
}
