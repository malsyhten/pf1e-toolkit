/**
 * characterSheet.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-party-hud plugin (phase 2 of the
 * merge), unchanged apart from import paths.
 */
import { CharacterStats } from "../shared/heroLab";
import { HpOverrideController, resolveCurrentHp, createHpInput } from "./hpOverride";

export interface SheetBlockConfig {
	character: string | null;
	showCompanions: boolean;
}

export function parseSheetConfig(source: string): SheetBlockConfig {
	const config: SheetBlockConfig = { character: null, showCompanions: true };
	for (const rawLine of source.split("\n")) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const [key, ...rest] = line.split(":");
		const value = rest.join(":").trim();
		if (key.trim() === "character") config.character = value;
		else if (key.trim() === "showCompanions") config.showCompanions = value.toLowerCase() !== "false";
	}
	return config;
}

function statBox(container: HTMLElement, label: string, value: string | number | null) {
	if (value === null || value === undefined || value === "") return;
	const box = container.createDiv({ cls: "pf1e-sheet-box" });
	box.createEl("span", { cls: "pf1e-sheet-box-label", text: label });
	box.createEl("span", { cls: "pf1e-sheet-box-value", text: String(value) });
}

/** A visually-merged cluster of related boxes (e.g. AC/Touch/Flat-footed, or Fort/Ref/Will) — see .pf1e-sheet-box-group in styles.css. */
function statBoxGroup(container: HTMLElement): HTMLElement {
	return container.createDiv({ cls: "pf1e-sheet-box-group" });
}

function hpStatBox(container: HTMLElement, c: CharacterStats, controller: HpOverrideController) {
	if (c.hpMax === null) return;
	const current = resolveCurrentHp(c, controller) ?? c.hpMax;
	const box = container.createDiv({ cls: "pf1e-sheet-box" });
	box.createEl("span", { cls: "pf1e-sheet-box-label", text: "HP" });
	const value = box.createEl("span", { cls: "pf1e-sheet-box-value" });
	createHpInput(value, c.name, controller, current, () => {}, "pf1e-sheet-hp-input");
	value.createSpan({ text: ` / ${c.hpMax}` });
}

function textRow(container: HTMLElement, text: string | null) {
	if (!text) return;
	container.createEl("p", { cls: "pf1e-sheet-text-row", text });
}

function extrasFor(c: CharacterStats, section: string): string[] {
	return c.extras[section] ?? [];
}

function renderOneSheet(container: HTMLElement, c: CharacterStats, controller: HpOverrideController) {
	const sheet = container.createDiv({ cls: "pf1e-sheet-card" });

	// --- header ---
	const header = sheet.createDiv({ cls: "pf1e-sheet-header" });
	header.createEl("h3", { cls: "pf1e-sheet-name", text: c.name });
	if (c.descriptor) header.createEl("div", { cls: "pf1e-sheet-descriptor", text: c.descriptor });
	const initRow = header.createDiv({ cls: "pf1e-sheet-init-row" });
	if (c.initiative) initRow.createEl("span", { text: `Init ${c.initiative}` });
	if (c.perception) initRow.createEl("span", { text: `Perception ${c.perception}` });

	// --- defense ---
	const defense = sheet.createDiv({ cls: "pf1e-sheet-section" });
	defense.createEl("h4", { text: "Defense" });
	const defBoxes = defense.createDiv({ cls: "pf1e-sheet-box-row" });
	const acGroup = statBoxGroup(defBoxes);
	statBox(acGroup, "AC", c.ac);
	statBox(acGroup, "Touch", c.touch);
	statBox(acGroup, "Flat-footed", c.flatFooted);
	hpStatBox(defBoxes, c, controller);
	const savesGroup = statBoxGroup(defBoxes);
	statBox(savesGroup, "Fort", c.fort);
	statBox(savesGroup, "Ref", c.ref);
	statBox(savesGroup, "Will", c.will);
	for (const extra of extrasFor(c, "Defense")) textRow(defense, extra);

	// --- offense ---
	const offense = sheet.createDiv({ cls: "pf1e-sheet-section" });
	offense.createEl("h4", { text: "Offense" });
	textRow(offense, c.speed);
	textRow(offense, c.melee);
	textRow(offense, c.ranged);
	for (const extra of extrasFor(c, "Offense")) textRow(offense, extra);

	// --- statistics ---
	const stats = sheet.createDiv({ cls: "pf1e-sheet-section" });
	stats.createEl("h4", { text: "Statistics" });
	if (c.abilities) {
		const abilBoxes = stats.createDiv({ cls: "pf1e-sheet-box-row" });
		statBox(abilBoxes, "Str", c.abilities.str);
		statBox(abilBoxes, "Dex", c.abilities.dex);
		statBox(abilBoxes, "Con", c.abilities.con);
		statBox(abilBoxes, "Int", c.abilities.int);
		statBox(abilBoxes, "Wis", c.abilities.wis);
		statBox(abilBoxes, "Cha", c.abilities.cha);
	}
	const combatBoxes = stats.createDiv({ cls: "pf1e-sheet-box-row" });
	statBox(combatBoxes, "Base Atk", c.baseAtk);
	statBox(combatBoxes, "CMB", c.cmb);
	statBox(combatBoxes, "CMD", c.cmd);
	textRow(stats, c.feats);
	textRow(stats, c.traits);
	textRow(stats, c.skillsRaw);
	textRow(stats, c.languages);
	textRow(stats, c.specialQualities);
	for (const extra of extrasFor(c, "Statistics")) textRow(stats, extra);

	// --- special abilities ---
	const abilitiesExtras = extrasFor(c, "Special Abilities");
	if (abilitiesExtras.length) {
		const abilities = sheet.createDiv({ cls: "pf1e-sheet-section" });
		abilities.createEl("h4", { text: "Special abilities" });
		for (const extra of abilitiesExtras) textRow(abilities, extra);
	}
}

export function renderCharacterSheet(container: HTMLElement, characters: CharacterStats[], config: SheetBlockConfig, controller: HpOverrideController) {
	container.empty();
	container.addClass("pf1e-sheet-root");

	if (!config.character) {
		container.createEl("div", {
			cls: "pf1e-hud-empty",
			text: "Add a `character: <name>` line to this block to pick who to show.",
		});
		return;
	}

	const wanted = config.character.toLowerCase();
	const match = characters.find((c) => c.name.toLowerCase().includes(wanted));

	if (!match) {
		container.createEl("div", {
			cls: "pf1e-hud-empty",
			text: `No character matching "${config.character}" found in the watched folder.`,
		});
		return;
	}

	renderOneSheet(container, match, controller);
	if (config.showCompanions) {
		for (const companion of match.companions) renderOneSheet(container, companion, controller);
	}
}
