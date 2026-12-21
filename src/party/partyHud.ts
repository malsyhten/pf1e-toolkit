/**
 * partyHud.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-party-hud plugin (phase 2 of the
 * merge), unchanged apart from import paths.
 */
import { CharacterStats } from "../shared/heroLab";
import { HpOverrideController, resolveCurrentHp, createHpInput } from "./hpOverride";

export interface PartyBlockConfig {
	/** Optional allow-list of character names (case-insensitive substring match). Empty = show all. */
	characters: string[];
	/** Whether to also render each PC's companions/familiars as smaller sub-cards. */
	showCompanions: boolean;
}

export function parseBlockConfig(source: string): PartyBlockConfig {
	const config: PartyBlockConfig = { characters: [], showCompanions: true };
	for (const rawLine of source.split("\n")) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const [key, ...rest] = line.split(":");
		const value = rest.join(":").trim();
		if (key.trim() === "characters") {
			config.characters = value
				.replace(/^\[|\]$/g, "")
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean);
		} else if (key.trim() === "showCompanions") {
			config.showCompanions = value.toLowerCase() !== "false";
		}
	}
	return config;
}

function renderCard(container: HTMLElement, c: CharacterStats, controller: HpOverrideController) {
	const card = container.createDiv({ cls: "pf1e-hud-card" });
	card.createEl("div", { cls: "pf1e-hud-name", text: c.name });
	if (c.descriptor) card.createEl("div", { cls: "pf1e-hud-descriptor", text: c.descriptor });

	const stats = card.createDiv({ cls: "pf1e-hud-stats" });

	const hpRow = stats.createDiv({ cls: "pf1e-hud-hp-row" });
	const label = hpRow.createEl("span", { cls: "pf1e-hud-hp-label", text: "HP " });
	const bar = hpRow.createDiv({ cls: "pf1e-hud-hp-bar" });
	const fill = bar.createDiv({ cls: "pf1e-hud-hp-fill" });

	const applyFill = (current: number) => {
		const pct = c.hpMax !== null && c.hpMax > 0 ? Math.max(0, Math.min(1, current / c.hpMax)) : 1;
		fill.setCssProps({ "--pf1e-fill": `${Math.round(pct * 100)}%` });
		fill.classList.remove("pf1e-hud-hp-critical", "pf1e-hud-hp-hurt");
		if (pct <= 0.25) fill.classList.add("pf1e-hud-hp-critical");
		else if (pct <= 0.5) fill.classList.add("pf1e-hud-hp-hurt");
	};

	if (c.hpMax !== null) {
		const current = resolveCurrentHp(c, controller) ?? c.hpMax;
		createHpInput(label, c.name, controller, current, applyFill, "pf1e-hud-hp-input");
		label.createSpan({ text: ` / ${c.hpMax}` });
		applyFill(current);
	} else {
		label.createSpan({ text: "?" });
		applyFill(0);
	}

	const grid = stats.createDiv({ cls: "pf1e-hud-grid" });
	const addStatTo = (parent: HTMLElement, label: string, value: string | number | null) => {
		if (value === null || value === undefined || value === "") return;
		const el = parent.createDiv({ cls: "pf1e-hud-stat" });
		el.createEl("span", { cls: "pf1e-hud-stat-label", text: label });
		el.createEl("span", { cls: "pf1e-hud-stat-value", text: String(value) });
	};
	const addStat = (label: string, value: string | number | null) => addStatTo(grid, label, value);
	/** A visually-merged cluster of related stats (e.g. AC/Touch/Flat, or Fort/Ref/Will) — see .pf1e-hud-stat-group in styles.css. */
	const addStatGroup = (entries: [string, string | number | null][]) => {
		const group = grid.createDiv({ cls: "pf1e-hud-stat-group" });
		for (const [label, value] of entries) addStatTo(group, label, value);
	};

	addStatGroup([
		["AC", c.ac],
		["Touch", c.touch],
		["Flat", c.flatFooted],
	]);
	addStat("Init", c.initiative);
	addStatGroup([
		["Fort", c.fort],
		["Ref", c.ref],
		["Will", c.will],
	]);
	addStat("Perc", c.perception);
}

export function renderPartyHud(container: HTMLElement, characters: CharacterStats[], config: PartyBlockConfig, controller: HpOverrideController) {
	container.empty();
	container.addClass("pf1e-hud-root");

	let filtered = characters;
	if (config.characters.length > 0) {
		const wanted = config.characters.map((s) => s.toLowerCase());
		filtered = characters.filter((c) => wanted.some((w) => c.name.toLowerCase().includes(w)));
	}

	if (filtered.length === 0) {
		container.createEl("div", {
			cls: "pf1e-hud-empty",
			text: "No matching characters found. Check the watched folder in plugin settings and the `characters:` filter on this block.",
		});
		return;
	}

	const grid = container.createDiv({ cls: "pf1e-hud-party-grid" });
	for (const c of filtered) {
		renderCard(grid, c, controller);
		if (config.showCompanions) {
			for (const companion of c.companions) {
				renderCard(grid, companion, controller);
			}
		}
	}
}
