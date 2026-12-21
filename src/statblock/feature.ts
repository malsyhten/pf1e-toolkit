/**
 * feature.ts
 *
 * Stat block feature: the code-block processors and the card renderer.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js. The rendering
 * path is that bundle's own `renderStatBlockCard`/`wire*` code unchanged; what
 * moved is ownership — the plugin class, settings tab and webhook client
 * belonged to a standalone plugin, and now belong to the toolkit
 * (`src/main.ts`, `src/settings.ts`, `src/shared/discord.ts`).
 */
import { App, MarkdownPostProcessorContext, MarkdownRenderChild, MarkdownRenderer, Notice, Plugin } from "obsidian";
import { keepClicksInBlock } from "../shared/blockClicks";
import { parseYamlStatblockSource } from "./parse/yaml-statblock";
import { parseHeroLabText } from "./parse/herolab-txt";
import { renderStatBlockHeader } from "./render/statblock-header";
import { renderDefense } from "./render/statblock-defense";
import { renderAttacks } from "./render/statblock-attacks";
import { renderSpecialAbilities } from "./render/statblock-abilities";
import { renderStatBlockBodyMarkdown } from "./render/statblock-markdown";
import { StatBlock } from "./types";
import { parseWeapon, rollFullAttack, rollWeaponAttack } from "../encounter/weaponAttack";
import type { OverlayEvent } from "../encounter/overlayEvents";

export interface StatblockFeatureDeps {
	/** Where a clicked Fort/Ref/Will roll goes. */
	postSaveRoll(message: string): void;
	/** Where a clicked Melee/Ranged attack chip's roll goes. */
	postAttackRoll(message: string): void;
	/** Hands a roll to the OBS dice overlay. A no-op when the overlay is turned off in settings. */
	emitOverlay(event: OverlayEvent): void;
}

/** The toolkit's own fence, always registered. */
const OWN_FENCE = "pf1e-statblock";
/** The plain fence 3,700+ blocks in this vault already use — claimed only when it's free. */
const LEGACY_FENCE = "statblock";
/** Plugins that register `statblock` themselves. Fantasy Statblocks is the popular one; the
 * standalone pf1e-statblock is this toolkit's own predecessor, which may still be enabled
 * mid-migration. Two processors on one fence is a conflict, so the toolkit yields. */
const LEGACY_FENCE_OWNERS = ["obsidian-5e-statblocks", "pf1e-statblock"];

interface PluginRegistry {
	enabledPlugins?: Set<string>;
}

function conflictingFenceOwner(plugin: Plugin): string | undefined {
	const enabled = ((plugin.app as App & { plugins?: PluginRegistry }).plugins?.enabledPlugins) ?? new Set<string>();
	return LEGACY_FENCE_OWNERS.find((id) => enabled.has(id));
}

/** Registers both stat-block processors. Returns the fences actually claimed. */
export function registerStatblockFeature(plugin: Plugin, deps: StatblockFeatureDeps): string[] {
	const claimed: string[] = [];

	const renderYaml = (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
		keepClicksInBlock(el);
		const statblock = parseYamlStatblockSource(source, { file: ctx.sourcePath });
		if (!statblock) {
			el.createDiv({ cls: "pf1e-statblock" }).createEl("pre", { text: source });
			return;
		}
		renderStatBlockCard(plugin.app, statblock, el, ctx, deps);
	};

	plugin.registerMarkdownCodeBlockProcessor(OWN_FENCE, renderYaml);
	claimed.push(OWN_FENCE);

	const owner = conflictingFenceOwner(plugin);
	if (owner) {
		new Notice(
			`PF1e Toolkit: "${owner}" already handles \`\`\`${LEGACY_FENCE} blocks, so the toolkit left that fence alone. ` +
				`Use \`\`\`${OWN_FENCE} instead, or disable ${owner}.`
		);
	} else {
		plugin.registerMarkdownCodeBlockProcessor(LEGACY_FENCE, renderYaml);
		claimed.push(LEGACY_FENCE);
	}

	plugin.registerMarkdownCodeBlockProcessor("herolab", (source, el, ctx) => {
		keepClicksInBlock(el);
		const statblocks = parseHeroLabText(source, { file: ctx.sourcePath });
		if (statblocks.length === 0) {
			el.createDiv({ cls: "pf1e-statblock" }).createEl("pre", { text: source });
			return;
		}
		for (const statblock of statblocks) {
			renderStatBlockCard(plugin.app, statblock, el, ctx, deps);
		}
	});
	claimed.push("herolab");

	return claimed;
}

/** Rolls a chip's attack and posts it, the same way the encounter tracker's attack buttons do.
 * An entry with iteratives ("+21/+16/+11") rolls every one, matching the `/gmattack` command
 * the chip used to copy; a single-bonus entry rolls once. */
function wireAttackRollButtons(card: HTMLElement, deps: StatblockFeatureDeps): void {
	card.querySelectorAll(".pf1e-statblock-chip-clickable").forEach((btn) => {
		btn.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const line = btn.getAttribute("data-attack") || "";
			const creature = btn.getAttribute("data-creature") || "";
			const weapon = parseWeapon(line);
			if (!weapon) {
				new Notice(`Couldn't read attack numbers off "${line}"`);
				return;
			}
			if (weapon.atkBonuses.length > 1) {
				const { message, events } = rollFullAttack(creature || weapon.name, [weapon]);
				deps.postAttackRoll(message);
				for (const event of events) deps.emitOverlay(event);
			} else {
				const header = creature ? `**${creature}** — ${weapon.name}:` : `**${weapon.name}**:`;
				const { message, event } = rollWeaponAttack(header, weapon, undefined, creature);
				deps.postAttackRoll(message);
				if (event) deps.emitOverlay(event);
			}
		});
	});
}

function wireSaveRollButtons(card: HTMLElement, deps: StatblockFeatureDeps): void {
	card.querySelectorAll(".pf1e-statblock-box-save-clickable").forEach((btn) => {
		btn.addEventListener("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const saveName = btn.getAttribute("data-save-name") || "";
			const mod = parseInt(btn.getAttribute("data-save-mod") || "0", 10);
			const creature = btn.getAttribute("data-creature") || "";
			const d20 = Math.floor(Math.random() * 20) + 1;
			const total = d20 + mod;
			deps.postSaveRoll(`**${creature}** — ${saveName} save: \`d20 (${d20}) + ${mod}\` = **${total}**`);
		});
	});
}

export function renderStatBlockCard(
	app: App,
	statblock: StatBlock,
	el: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	deps: StatblockFeatureDeps
): void {
	const card = el.createDiv({ cls: "pf1e-statblock" });
	renderStatBlockHeader(card, statblock);
	wireSaveRollButtons(card, deps);
	renderDefense(card, statblock);
	if (renderAttacks(card, statblock)) wireAttackRollButtons(card, deps);
	const body = card.createDiv({ cls: "pf1e-statblock-body" });
	const child = new MarkdownRenderChild(body);
	ctx.addChild(child);
	void MarkdownRenderer.render(app, renderStatBlockBodyMarkdown(statblock), body, ctx.sourcePath, child);
	renderSpecialAbilities(card, statblock);
}
