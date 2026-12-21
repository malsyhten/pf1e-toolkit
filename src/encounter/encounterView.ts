/**
 * encounterView.ts
 *
 * Renders one `​```encounter` block: header + XP budget badge, a toolbar,
 * and one row per combatant (initiative/name/HP/AC/conditions). All
 * mutations go through `callbacks.mutate`, which the caller (main.ts) wires
 * to "apply to state, persist, re-render".
 */
import { EncounterConfig } from "./encounterConfig";
import { Combatant, PartyApi } from "./combatant";
import {
	EncounterState,
	getCurrentHp,
	setCurrentHp,
	setInitiative,
	rollMissingInitiative,
	sortedOrder,
	advanceTurn,
	addCondition,
	removeCondition,
	setRemoved,
	setNameHidden,
	addExtraMonster,
	deleteExtraMonster,
	hpStatus,
	emptyState,
} from "./combatState";
import { computeXpBudget, DifficultyThresholds } from "./xpBudget";
import { buildInitiativeMessage } from "./initiativeMessage";
import { aggregateConditionEffects, applyEffectToDefense } from "./conditionEffects";
import { CONDITIONS } from "./conditions";
import { rollWeaponAttack, rollFullAttack, splitAttackRoutines } from "./weaponAttack";
import { saveEvent, type OverlayEvent } from "./overlayEvents";
import { Notice, setIcon } from "obsidian";

export interface EncounterCallbacks {
	mutate(fn: (state: EncounterState) => void): void;
	isExpanded(id: string): boolean;
	toggleExpanded(id: string): void;
	isConditionPickerOpen(id: string): boolean;
	toggleConditionPicker(id: string): void;
	isAddEnemyOpen(): boolean;
	toggleAddEnemyOpen(): void;
	/** Posts (or, if unconfigured/failed, copies to clipboard) a formatted initiative order — see main.ts. */
	postToDiscord(message: string): void;
	/** Same posting path as postToDiscord, just a different failure-notice wording — see main.ts. */
	postSaveRoll(message: string): void;
	/** Same posting path as postToDiscord, just a different failure-notice wording — see main.ts. */
	postAttackRoll(message: string): void;
	/** Hands a roll to the OBS dice overlay. A no-op when the overlay is turned off in settings. */
	emitOverlay(event: OverlayEvent): void;
	/** Renders the combatant's full stat block (pf1e-statblock card / pf1e-sheet) into `container`. */
	renderDetail(c: Combatant, container: HTMLElement): void;
}

function createNumberInput(
	parent: HTMLElement,
	cls: string,
	value: number | null,
	placeholder: string,
	onCommit: (value: number | null) => void
): HTMLInputElement {
	const input = parent.createEl("input", { cls, attr: { type: "number", placeholder } });
	if (value !== null) input.value = String(value);
	const commit = () => {
		const raw = input.value.trim();
		if (raw === "") {
			onCommit(null);
			return;
		}
		const parsed = Number(raw);
		onCommit(Number.isFinite(parsed) ? Math.trunc(parsed) : null);
	};
	input.addEventListener("change", commit);
	input.addEventListener("keydown", (e) => {
		if (e.key === "Enter") {
			e.preventDefault();
			input.blur();
		}
	});
	input.addEventListener("click", (e) => e.stopPropagation());
	return input;
}

/** Rolls d20 + the combatant's save modifier locally and posts the result to Discord, styled to match
 * Mathfinder's own `/save` slash command output — same "roll here, post the text" pattern as "Roll Initiative". */
function renderSaveButton(
	parent: HTMLElement,
	c: Combatant,
	shortLabel: string,
	modifier: number,
	saveName: "Fortitude" | "Reflex" | "Will",
	callbacks: EncounterCallbacks
) {
	const signed = modifier >= 0 ? `+${modifier}` : `${modifier}`;
	const btn = parent.createEl("button", {
		cls: "pf1e-encounter-stat-box pf1e-encounter-save-btn",
		text: `${shortLabel} ${signed}`,
		attr: {
			type: "button",
			"aria-label": `Roll ${saveName} save`,
			title: `Roll ${saveName} save and post to Discord`,
		},
	});
	btn.addEventListener("click", (e) => {
		e.stopPropagation();
		const d20 = Math.floor(Math.random() * 20) + 1;
		const total = d20 + modifier;
		const message = `**${c.name}** — ${saveName} save: \`d20 (${d20}) + ${modifier}\` = **${total}**`;
		callbacks.postSaveRoll(message);
		callbacks.emitOverlay(saveEvent(c.name, saveName, d20, modifier, total));
	});
}

/** Rolls one weapon's attack (with a crit-confirmation roll if it threatens) and damage (with its
 * crit-multiplied damage if confirmed), formatted to match Mathfinder's own `/attack` output exactly
 * (dice logic ported from `mathfinder/rolls.py`/`bot.py` — see `weaponAttack.ts`), and posts it to
 * Discord — same "roll here, post the text" pattern as "Roll Initiative" and the save buttons. */
function renderAttackButtons(parent: HTMLElement, c: Combatant, callbacks: EncounterCallbacks) {
	if (!c.attacks || c.attacks.length === 0) return;
	const group = parent.createDiv({ cls: "pf1e-encounter-attacks-row" });
	for (const weapon of c.attacks) {
		const bonus = weapon.atkBonuses[0] ?? 0;
		const signed = bonus >= 0 ? `+${bonus}` : `${bonus}`;
		const btn = group.createEl("button", {
			cls: "pf1e-encounter-stat-box pf1e-encounter-attack-btn",
			text: `${weapon.name} ${signed}`,
			attr: {
				type: "button",
				"aria-label": `Roll ${weapon.name} attack`,
				title: `Roll ${weapon.name} attack and damage, and post to Discord`,
			},
		});
		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			const { message, event } = rollWeaponAttack(`**${c.name}** — ${weapon.name}:`, weapon, undefined, c.name);
			callbacks.postAttackRoll(message);
			if (event) callbacks.emitOverlay(event);
		});
	}

	// One button per routine the monster could actually full-attack with: its melee option and its
	// ranged option are separate actions in the same round, so they never roll together. The kind is
	// only named on the button when there's more than one routine to tell apart.
	const routines = splitAttackRoutines(c.attacks);
	const labelKind = routines.length > 1;
	for (const routine of routines) {
		// Only worth offering when there's more than one swing to roll -- a single-attack routine has
		// nothing a "full attack" would add over its one weapon button above (mirrors Mathfinder's own
		// `/fattack` guard: "only has one attack — use /attack instead").
		if (routine.swings < 2) continue;
		// Several " or " options of one kind are told apart by their first attack; otherwise melee
		// vs. ranged is enough.
		const sameKind = routines.filter((r) => r.kind === routine.kind).length > 1;
		const kindLabel = sameKind ? routine.label : routine.kind === "melee" ? "Melee" : "Ranged";
		const text = labelKind ? `Full Attack (${kindLabel})` : "Full Attack";
		const fullAttackBtn = group.createEl("button", {
			cls: "pf1e-encounter-stat-box pf1e-encounter-attack-btn pf1e-encounter-full-attack-btn",
			text,
			attr: {
				type: "button",
				"aria-label": `Roll ${text.toLowerCase()}`,
				title: `Roll every attack in this monster's ${routine.kind} full attack routine and post to Discord`,
			},
		});
		fullAttackBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			const { message, events } = rollFullAttack(c.name, routine.attacks, labelKind ? kindLabel : null);
			callbacks.postAttackRoll(message);
			for (const event of events) callbacks.emitOverlay(event);
		});
	}
}

function renderConditionToggle(parent: HTMLElement, c: Combatant, callbacks: EncounterCallbacks) {
	const btn = parent.createEl("button", {
		cls: "pf1e-encounter-condition-toggle",
		attr: { "aria-label": "Add/edit conditions", title: "Add/edit conditions" },
	});
	setIcon(btn, "plus-circle");
	btn.addEventListener("click", (e) => {
		e.stopPropagation();
		callbacks.toggleConditionPicker(c.id);
	});
}

function renderHpCell(
	parent: HTMLElement,
	c: Combatant,
	state: EncounterState,
	party: PartyApi | null,
	callbacks: EncounterCallbacks
) {
	if (c.maxHp === null) {
		parent.createSpan({ cls: "pf1e-encounter-hp-unknown", text: "—" });
		renderConditionToggle(parent, c, callbacks);
		return;
	}
	const current = getCurrentHp(state, c, party) ?? c.maxHp;
	const status = hpStatus(current, c.maxHp);
	const hud = parent.createDiv({ cls: `pf1e-encounter-hp ${status.cls}` });
	const bar = hud.createDiv({ cls: "pf1e-encounter-hp-bar" });
	const pct = c.maxHp > 0 ? Math.max(0, Math.min(1, current / c.maxHp)) : 0;
	bar.createDiv({ cls: "pf1e-encounter-hp-fill" }).setCssProps({ "--pf1e-fill": `${pct * 100}%` });
	const readout = hud.createDiv({ cls: "pf1e-encounter-hp-readout" });
	createNumberInput(readout, "pf1e-encounter-hp-input", current, "hp", (value) => {
		callbacks.mutate((s) => setCurrentHp(s, c, party, value ?? current));
	});
	readout.createSpan({ cls: "pf1e-encounter-hp-max", text: ` / ${c.maxHp}` });
	readout.createSpan({ cls: "pf1e-encounter-hp-status", text: status.label });
	renderConditionToggle(parent, c, callbacks);
}

/** Whether this combatant has anything for its conditions row to show: existing chips, or the add-picker toggled open. */
function hasConditionsContent(c: Combatant, state: EncounterState, callbacks: EncounterCallbacks): boolean {
	const cs = state.combatants[c.id];
	return (cs?.conditions.length ?? 0) > 0 || callbacks.isConditionPickerOpen(c.id);
}

function renderConditions(
	parent: HTMLElement,
	c: Combatant,
	state: EncounterState,
	callbacks: EncounterCallbacks
) {
	const wrap = parent.createDiv({ cls: "pf1e-encounter-conditions" });
	const cs = state.combatants[c.id];
	for (const cond of cs?.conditions ?? []) {
		const chip = wrap.createSpan({ cls: "pf1e-encounter-condition-chip" });
		chip.createSpan({
			text: cond.roundsLeft !== null ? `${cond.name} (${cond.roundsLeft})` : cond.name,
		});
		const remove = chip.createEl("button", { cls: "pf1e-encounter-condition-remove", text: "×" });
		remove.addEventListener("click", () => {
			callbacks.mutate((s) => removeCondition(s, c.id, cond.name));
		});
	}

	if (!callbacks.isConditionPickerOpen(c.id)) return;

	const picker = wrap.createDiv({ cls: "pf1e-encounter-condition-add" });
	const active = new Set((cs?.conditions ?? []).map((cond) => cond.name));
	const select = picker.createEl("select");
	select.createEl("option", { value: "", text: "Condition…" });
	for (const name of CONDITIONS) {
		if (active.has(name)) continue;
		select.createEl("option", { value: name, text: name });
	}
	const rounds = picker.createEl("input", {
		cls: "pf1e-encounter-condition-rounds",
		attr: { type: "number", placeholder: "#", "aria-label": "Rounds remaining" },
	});
	const addBtn = picker.createEl("button", { text: "Add" });
	addBtn.addEventListener("click", () => {
		const name = select.value;
		if (!name) return;
		const roundsLeft = rounds.value.trim() === "" ? null : Number(rounds.value);
		callbacks.mutate((s) => addCondition(s, c.id, name, Number.isFinite(roundsLeft as number) ? roundsLeft : null));
	});
}

function renderRow(
	table: HTMLElement,
	c: Combatant,
	state: EncounterState,
	party: PartyApi | null,
	isCurrentTurn: boolean,
	callbacks: EncounterCallbacks
) {
	const row = table.createDiv({ cls: "pf1e-encounter-row" + (isCurrentTurn ? " is-current-turn" : "") });

	const initCell = row.createDiv({ cls: "pf1e-encounter-cell pf1e-encounter-cell-init" });
	createNumberInput(initCell, "pf1e-encounter-init-input", state.combatants[c.id]?.initiative ?? null, "init", (value) => {
		callbacks.mutate((s) => setInitiative(s, c.id, value));
	});

	const nameCell = row.createDiv({ cls: "pf1e-encounter-cell pf1e-encounter-cell-name" });
	const nameMain = nameCell.createDiv({ cls: "pf1e-encounter-name-main" });
	nameMain.createSpan({ cls: `pf1e-encounter-badge pf1e-encounter-badge-${c.kind}`, text: c.kind === "pc" ? "PC" : "Monster" });
	nameMain.createSpan({ cls: "pf1e-encounter-name", text: c.name, attr: { title: c.name } });
	if (c.cr) nameMain.createSpan({ cls: "pf1e-encounter-cr", text: `CR ${c.cr}` });

	if (c.kind === "monster") {
		const hidden = state.combatants[c.id]?.nameHidden ?? false;
		const hideToggle = nameMain.createEl("button", {
			cls: "pf1e-encounter-hide-toggle" + (hidden ? " is-hidden" : ""),
			attr: {
				"aria-label": hidden ? "Name hidden from Discord — click to reveal" : "Name visible in Discord — click to hide",
				title: hidden ? "Name hidden from Discord — click to reveal" : "Name visible in Discord — click to hide",
			},
		});
		setIcon(hideToggle, hidden ? "eye-off" : "eye");
		hideToggle.addEventListener("click", (e) => {
			e.stopPropagation();
			callbacks.mutate((s) => setNameHidden(s, c.id, !hidden));
		});
	}

	const canExpand = c.kind === "pc" || c.statblockRaw !== null;
	const expanded = callbacks.isExpanded(c.id);
	if (canExpand || c.unresolved) {
		const nameMeta = nameCell.createDiv({ cls: "pf1e-encounter-name-meta" });
		if (canExpand) {
			const toggle = nameMeta.createEl("button", {
				cls: "pf1e-encounter-toggle-btn",
				text: expanded ? "▾ Full stat block" : "▸ Full stat block",
			});
			toggle.addEventListener("click", () => callbacks.toggleExpanded(c.id));
		}
		if (c.unresolved) {
			nameMeta.createSpan({ cls: "pf1e-encounter-unresolved", text: "no matching statblock found" });
		}
	}

	const hpCell = row.createDiv({ cls: "pf1e-encounter-cell pf1e-encounter-cell-hp" });
	renderHpCell(hpCell, c, state, party, callbacks);

	const acCell = row.createDiv({ cls: "pf1e-encounter-cell pf1e-encounter-cell-ac" });
	const conditionNames = (state.combatants[c.id]?.conditions ?? []).map((cond) => cond.name);
	const effect = aggregateConditionEffects(conditionNames);
	const defense = applyEffectToDefense(c.ac, c.touch, c.flatFooted, effect);

	const acLine = acCell.createDiv({
		cls: "pf1e-encounter-ac-line" + (effect.ac !== 0 || effect.loseDexToAC ? " is-modified" : ""),
	});
	if (defense.ac !== null) {
		const acGroup = acLine.createSpan({ cls: "pf1e-encounter-stat-group" });
		acGroup.createSpan({ cls: "pf1e-encounter-stat-box", text: `AC ${defense.ac}` });
		acGroup.createSpan({ cls: "pf1e-encounter-stat-box", text: `T ${defense.touch ?? "—"}` });
		acGroup.createSpan({ cls: "pf1e-encounter-stat-box", text: `FF ${defense.flatFooted ?? "—"}` });
		if (c.cmd) acLine.createSpan({ cls: "pf1e-encounter-cmd", text: ` CMD ${c.cmd}` });
	} else {
		acLine.setText("—");
	}

	if (c.fort !== null && c.ref !== null && c.will !== null) {
		const savesRow = acCell.createDiv({ cls: "pf1e-encounter-saves-row" });
		const savesGroup = savesRow.createSpan({ cls: "pf1e-encounter-stat-group" });
		renderSaveButton(savesGroup, c, "F", c.fort, "Fortitude", callbacks);
		renderSaveButton(savesGroup, c, "R", c.ref, "Reflex", callbacks);
		renderSaveButton(savesGroup, c, "W", c.will, "Will", callbacks);
	}

	renderAttackButtons(acCell, c, callbacks);

	const modParts: string[] = [];
	if (effect.attack) modParts.push(`Atk ${effect.attack}`);
	if (effect.damage) modParts.push(`Dmg ${effect.damage}`);
	if (effect.saves) modParts.push(`Saves ${effect.saves}`);
	if (effect.skills) modParts.push(`Skills ${effect.skills}`);
	if (effect.abilityChecks) modParts.push(`AbilChk ${effect.abilityChecks}`);
	if (effect.initiative) modParts.push(`Init ${effect.initiative}`);
	if (effect.strPenalty) modParts.push(`Str ${effect.strPenalty}`);
	if (effect.dexPenalty) modParts.push(`Dex ${effect.dexPenalty}`);
	if (modParts.length > 0 || effect.notes.length > 0) {
		acCell.createDiv({
			cls: "pf1e-encounter-condition-mods",
			text: modParts.length > 0 ? modParts.join(" · ") : "ⓘ details",
			attr: effect.notes.length > 0 ? { title: effect.notes.join("\n") } : {},
		});
	}

	if (hasConditionsContent(c, state, callbacks)) {
		const condCell = row.createDiv({ cls: "pf1e-encounter-cell pf1e-encounter-cell-conditions" });
		renderConditions(condCell, c, state, callbacks);
	}

	const removeCell = row.createDiv({ cls: "pf1e-encounter-cell pf1e-encounter-cell-remove" });
	const removeBtn = removeCell.createEl("button", {
		cls: "pf1e-encounter-remove-btn",
		attr: { "aria-label": "Remove from encounter", title: "Remove from encounter" },
	});
	setIcon(removeBtn, "trash-2");
	removeBtn.addEventListener("click", () => {
		callbacks.mutate((s) => setRemoved(s, c.id, true));
	});

	if (canExpand && expanded) {
		const detail = row.createDiv({ cls: "pf1e-encounter-detail" });
		callbacks.renderDetail(c, detail);
	}
}

export function renderEncounter(
	container: HTMLElement,
	config: EncounterConfig,
	state: EncounterState,
	combatants: Combatant[],
	party: PartyApi | null,
	thresholds: DifficultyThresholds,
	callbacks: EncounterCallbacks
) {
	container.empty();
	const root = container.createDiv({ cls: "pf1e-encounter" });

	if (!party) {
		root.createDiv({
			cls: "pf1e-encounter-notice",
			text: "PF1e Party HUD isn't installed/enabled — showing monsters only.",
		});
	}

	const active = combatants.filter((c) => !state.combatants[c.id]?.removed);
	const removed = combatants.filter((c) => state.combatants[c.id]?.removed);
	const order = sortedOrder(state, active);
	const currentId = order[state.turnIndex]?.id ?? null;

	const header = root.createDiv({ cls: "pf1e-encounter-header" });
	header.createEl("h3", { text: config.name });

	const budget = computeXpBudget(
		combatants.filter((c) => c.kind === "pc").map((c) => c.level ?? 1),
		combatants.filter((c) => c.kind === "monster" && !c.unresolved).map((c) => c.xp ?? 0),
		thresholds
	);
	const badge = header.createDiv({ cls: `pf1e-encounter-xp-badge pf1e-encounter-xp-${budget.difficulty.toLowerCase()}` });
	badge.setText(`${budget.difficulty} — ${budget.monsterXp.toLocaleString()} / ${budget.partyBudget.toLocaleString()} XP`);

	const roundInfo = header.createDiv({ cls: "pf1e-encounter-round-info" });
	roundInfo.setText(`Round ${state.round}${currentId ? ` — ${order[state.turnIndex].name}'s turn` : ""}`);

	const toolbar = root.createDiv({ cls: "pf1e-encounter-toolbar" });
	const rollBtn = toolbar.createEl("button", { text: "Roll Initiative" });
	rollBtn.addEventListener("click", () => {
		callbacks.mutate((s) => rollMissingInitiative(s, active));
		callbacks.postToDiscord(buildInitiativeMessage(sortedOrder(state, active), state));
	});
	const nextBtn = toolbar.createEl("button", { cls: "mod-cta", text: "Next Turn" });
	nextBtn.addEventListener("click", () => {
		callbacks.mutate((s) => {
			const result = advanceTurn(s, sortedOrder(s, active));
			for (const msg of result.expired) new Notice(`Condition expired — ${msg}`);
		});
	});
	const resetBtn = toolbar.createEl("button", {
		cls: "pf1e-encounter-reset-btn",
		attr: { "aria-label": "Reset encounter — clears HP, initiative, and conditions for everyone" },
	});
	setIcon(resetBtn, "rotate-ccw");
	resetBtn.addEventListener("click", () => {
		if (!window.confirm(`Reset "${config.name}"? This clears HP, initiative, and conditions for every combatant.`)) return;
		callbacks.mutate((s) => {
			// Reset clears tracked state, not the roster — enemies added at the table via "Add Enemy" stay.
			const extraMonsters = s.extraMonsters;
			Object.assign(s, emptyState());
			s.extraMonsters = extraMonsters;
		});
	});

	const addEnemyBtn = toolbar.createEl("button", { text: "+ Add Enemy" });
	addEnemyBtn.addEventListener("click", () => callbacks.toggleAddEnemyOpen());

	if (callbacks.isAddEnemyOpen()) {
		const addEnemyForm = root.createDiv({ cls: "pf1e-encounter-add-enemy" });
		const nameInput = addEnemyForm.createEl("input", {
			attr: { type: "text", placeholder: "Monster name (matches a ```statblock)" },
		});
		const countInput = addEnemyForm.createEl("input", {
			cls: "pf1e-encounter-add-enemy-count",
			attr: { type: "number", placeholder: "#", min: "1" },
		});
		countInput.value = "1";
		const confirmAdd = () => {
			const name = nameInput.value.trim();
			if (!name) return;
			const count = Number(countInput.value);
			callbacks.mutate((s) => addExtraMonster(s, name, Number.isFinite(count) ? count : 1));
			callbacks.toggleAddEnemyOpen();
		};
		const submitBtn = addEnemyForm.createEl("button", { cls: "mod-cta", text: "Add" });
		submitBtn.addEventListener("click", confirmAdd);
		nameInput.addEventListener("keydown", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				confirmAdd();
			}
		});
		nameInput.focus();
	}

	const table = root.createDiv({ cls: "pf1e-encounter-table" + (currentId ? " has-active" : "") });
	for (const c of order) {
		renderRow(table, c, state, party, c.id === currentId, callbacks);
	}

	if (removed.length > 0) {
		const removedSection = root.createDiv({ cls: "pf1e-encounter-removed" });
		removedSection.createEl("h4", { text: "Removed" });
		for (const c of removed) {
			const row = removedSection.createDiv({ cls: "pf1e-encounter-removed-row" });
			row.createSpan({ text: c.name });
			const restore = row.createEl("button", { text: "Restore" });
			restore.addEventListener("click", () => {
				callbacks.mutate((s) => setRemoved(s, c.id, false));
			});
			// Only "Add Enemy" additions can be deleted outright — config-defined monsters (from the block's
			// own `monsters:` list) would just reappear on the next reconcile, so they only get Restore.
			if (c.id.startsWith("extra:")) {
				const deleteBtn = row.createEl("button", { cls: "mod-warning", text: "Delete" });
				deleteBtn.addEventListener("click", () => {
					if (!window.confirm(`Permanently delete "${c.name}" from this encounter? This can't be undone.`)) return;
					callbacks.mutate((s) => deleteExtraMonster(s, c.id));
				});
			}
		}
	}
}
