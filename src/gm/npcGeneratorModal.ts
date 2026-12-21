/**
 * npcGeneratorModal.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 */
/**
 * npcGeneratorModal.ts
 *
 * The "flip a few cards" UI: rolls one NPC on open, shows it, and offers
 * Reroll / Export to note. It still opens straight onto a finished sketch --
 * nothing has to be filled in first.
 *
 * Stat-block suggestions resolve after the card renders (the first one builds
 * the vault index), so the card never waits on them and a reroll that happens
 * mid-scan can't paint the previous NPC's matches — `suggestFor` keys the
 * result to the NPC it was asked about.
 *
 * Every section carries a lock toggle: locked sections survive Reroll, so the
 * usual "this name is perfect, everything else isn't" case takes one click per
 * keeper rather than rerolling until all six line up at once.
 *
 * Above the card (2026-09-28), four optional pickers -- style, role, standing,
 * gender -- for when the scene already knows what it needs ("a Gothic
 * gravedigger"). Picking one changes only what it has to on the current
 * sketch rather than rerolling everything: a new standing keeps the role, a
 * new gender rerolls the name only if the old one no longer fits. "Any" just
 * stops constraining; it doesn't reroll. The pickers are remembered for the
 * rest of the Obsidian session (see GmFeature), since a GM prepping one
 * village tends to want the same style all evening.
 */
import { App, Modal, Notice, setIcon } from "obsidian";
import {
	GeneratedNpc,
	generateNpc,
	personalityComposite,
	appearanceComposite,
	roleComposite,
	secretComposite,
	nameFitsGender,
	NpcLocks,
	NpcPins,
	NO_LOCKS,
	ALL_LOCKS,
	NO_PINS,
	anyLocked,
	allLocked,
	anyPinned,
} from "./npcGenerator";
import { NAME_FLAVORS, ROLES, STANDINGS, GENDERS, Gender } from "./tables";
import { exportNpcToNote } from "./exportNote";
import { Suggestion } from "./statblockSuggest";

export interface NpcGeneratorModalDeps {
	getNpcFolder(): string;
	/** Null when suggestions are switched off in settings — the card then shows no section at all. */
	getSuggestions: ((npc: GeneratedNpc) => Promise<Suggestion[]>) | null;
	/** Where the pickers' choices live between openings. Absent = start from "Any" every time. */
	getPins?(): NpcPins;
	setPins?(pins: NpcPins): void;
}

interface PinOption {
	value: string;
	label: string;
}

export class NpcGeneratorModal extends Modal {
	private npc: GeneratedNpc;
	private deps: NpcGeneratorModalDeps;
	private suggestions: Suggestion[] = [];
	private locks: NpcLocks = { ...NO_LOCKS };
	private pins: NpcPins;

	constructor(app: App, deps: NpcGeneratorModalDeps) {
		super(app);
		this.deps = deps;
		this.pins = { ...NO_PINS, ...(deps.getPins?.() ?? {}) };
		this.npc = generateNpc(null, NO_LOCKS, this.pins);
	}

	onOpen() {
		this.render();
	}

	private render() {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass("pf1e-gm-npc-modal");

		const header = contentEl.createDiv({ cls: "pf1e-gm-npc-header" });
		header.createEl("h2", { text: "NPC Sketch" });
		if (anyPinned(this.pins)) {
			const clear = header.createEl("button", {
				cls: "pf1e-gm-npc-pins-clear",
				text: "Clear picks",
				attr: { type: "button", title: "Set every picker back to Any" },
			});
			clear.addEventListener("click", () => {
				this.pins = { ...NO_PINS };
				this.deps.setPins?.(this.pins);
				this.render();
			});
		}

		this.renderPins(contentEl);

		const card = contentEl.createDiv({ cls: "pf1e-gm-npc-card" });

		const nameRow = card.createDiv({ cls: "pf1e-gm-npc-name-row" });
		nameRow.createSpan({ cls: "pf1e-gm-npc-name", text: this.npc.fullName });
		nameRow.createSpan({ cls: "pf1e-gm-npc-tag", text: this.npc.flavor.label });
		this.renderLock(nameRow, "name", "name");

		const metaRow = card.createDiv({ cls: "pf1e-gm-npc-meta-row" });
		metaRow.createSpan({ cls: "pf1e-gm-npc-meta", text: capitalize(this.npc.gender) });
		this.renderLock(metaRow, "gender", "gender");

		this.renderSectionLabel(card, "Role", "role");
		card.createDiv({ cls: "pf1e-gm-npc-role", text: roleComposite(this.npc) });

		this.renderSectionLabel(card, "Appearance", "appearance");
		card.createDiv({ cls: "pf1e-gm-npc-appearance", text: appearanceComposite(this.npc) });

		this.renderSectionLabel(card, "Personality", "personality");
		card.createDiv({ cls: "pf1e-gm-npc-personality", text: personalityComposite(this.npc) });

		this.renderSectionLabel(card, "Quote", "quote");
		card.createDiv({ cls: "pf1e-gm-npc-quote", text: this.npc.quote.text });

		this.renderSectionLabel(card, "Secret", "secret", "pf1e-gm-npc-label-row-secret");
		const secret = card.createDiv({ cls: "pf1e-gm-npc-secret" });
		secret.createSpan({ cls: "pf1e-gm-npc-secret-mark", text: "GM only" });
		secret.createSpan({ text: secretComposite(this.npc) });

		if (this.deps.getSuggestions) this.renderSuggestions(card);

		const toolbar = contentEl.createDiv({ cls: "pf1e-gm-npc-toolbar" });

		if (anyLocked(this.locks)) {
			const unlockBtn = toolbar.createEl("button", {
				cls: "pf1e-gm-npc-unlock-all",
				text: "Unlock all",
				attr: { title: "Clear every lock" },
			});
			unlockBtn.addEventListener("click", () => {
				this.locks = { ...NO_LOCKS };
				this.render();
			});
		}

		const everythingLocked = allLocked(this.locks);
		const rerollBtn = toolbar.createEl("button", {
			text: everythingLocked ? "Everything locked" : "Reroll",
			attr: everythingLocked
				? { disabled: "true", title: "Unlock something to reroll it" }
				: { title: "Roll again — locked sections stay as they are" },
		});
		rerollBtn.addEventListener("click", () => {
			if (allLocked(this.locks)) return;
			this.replace(generateNpc(this.npc, this.locks, this.pins));
		});

		const exportBtn = toolbar.createEl("button", { cls: "mod-cta", text: "Export to note" });
		exportBtn.addEventListener("click", () => {
			void exportNpcToNote(this.app, this.npc, this.deps.getNpcFolder(), this.suggestions).catch((e) => {
				new Notice(`Failed to save NPC note: ${e instanceof Error ? e.message : String(e)}`);
			});
		});
	}

	/** Swaps in a new sketch and repaints. A kept role and standing means the same suggestions -- keep
	 * them rather than re-querying and flickering. */
	private replace(next: GeneratedNpc) {
		const previous = this.npc;
		this.npc = next;
		if (next.role !== previous.role || next.standing !== previous.standing) this.suggestions = [];
		this.render();
	}

	/** The pickers row: one select per pinnable field, "Any" first. */
	private renderPins(parent: HTMLElement) {
		const row = parent.createDiv({ cls: "pf1e-gm-npc-pins" });
		this.renderPin(
			row,
			"Style",
			"flavor",
			NAME_FLAVORS.map((f) => ({ value: f.id, label: f.label.replace(/-style$/, "") }))
		);
		this.renderPin(
			row,
			"Role",
			"role",
			[...ROLES]
				.sort((a, b) => a.label.localeCompare(b.label))
				.map((r) => ({ value: r.id, label: capitalize(r.label) }))
		);
		this.renderPin(
			row,
			"Standing",
			"standing",
			STANDINGS.map((s) => ({ value: s.id, label: s.short }))
		);
		this.renderPin(
			row,
			"Gender",
			"gender",
			GENDERS.map((g) => ({ value: g, label: capitalize(g) }))
		);
	}

	private renderPin(row: HTMLElement, label: string, key: keyof NpcPins, options: PinOption[]) {
		const current = this.pins[key];
		const wrap = row.createEl("label", { cls: "pf1e-gm-npc-pin" + (current ? " pf1e-gm-npc-pin-on" : "") });
		wrap.createSpan({ cls: "pf1e-gm-npc-pin-label", text: label });
		const select = wrap.createEl("select", { cls: "dropdown" });
		select.createEl("option", { text: "Any", attr: { value: "" } });
		for (const o of options) select.createEl("option", { text: o.label, attr: { value: o.value } });
		select.value = current ?? "";
		select.addEventListener("change", () => this.applyPin(key, select.value || null));
	}

	/**
	 * Records a picker change and applies it to the sketch on screen. Everything is held except the
	 * section the picker controls (plus whatever that change would otherwise leave contradictory), and
	 * that section's own lock is cleared -- choosing a new role is an unambiguous "not this one".
	 */
	private applyPin(key: keyof NpcPins, value: string | null) {
		this.pins = { ...this.pins, [key]: value };
		this.deps.setPins?.(this.pins);
		if (value === null) {
			this.render();
			return;
		}

		const hold: NpcLocks = { ...ALL_LOCKS };
		const pins: NpcPins = { ...this.pins };
		switch (key) {
			case "flavor":
				hold.name = this.locks.name = false;
				break;
			case "role":
				// Standing rerolls with it (unless pinned): the new job has its own odds.
				hold.role = this.locks.role = false;
				break;
			case "standing":
				hold.role = this.locks.role = false;
				pins.role ??= this.npc.role.id;
				break;
			case "gender": {
				const gender = value as Gender;
				hold.gender = this.locks.gender = false;
				if (!this.locks.name && !nameFitsGender(this.npc, gender)) {
					hold.name = false;
					pins.flavor ??= this.npc.flavor.id;
				}
				if (!this.locks.appearance && gender === "female" && this.npc.hairFeature.beard) hold.appearance = false;
				break;
			}
		}
		this.replace(generateNpc(this.npc, hold, pins));
	}

	/** A section heading with its lock toggle beside it. */
	private renderSectionLabel(card: HTMLElement, text: string, key: keyof NpcLocks, extraCls?: string) {
		const row = card.createDiv({ cls: extraCls ? `pf1e-gm-npc-label-row ${extraCls}` : "pf1e-gm-npc-label-row" });
		row.createSpan({ cls: "pf1e-gm-npc-section-label", text });
		this.renderLock(row, key, text.toLowerCase());
	}

	/** The lock button itself. Locked sections also get a class on the card so the whole modal reads
	 * at a glance as "these parts are settled". */
	private renderLock(parent: HTMLElement, key: keyof NpcLocks, what: string) {
		const locked = this.locks[key];
		const btn = parent.createEl("button", {
			cls: "pf1e-gm-npc-lock" + (locked ? " pf1e-gm-npc-lock-on" : ""),
			attr: {
				type: "button",
				"aria-label": locked ? `Unlock ${what}` : `Lock ${what}`,
				"aria-pressed": locked ? "true" : "false",
				title: locked ? `${capitalize(what)} is locked — Reroll leaves it alone` : `Lock ${what} against rerolls`,
			},
		});
		setIcon(btn, locked ? "lock" : "unlock");
		btn.addEventListener("click", (e) => {
			e.stopPropagation();
			this.locks = { ...this.locks, [key]: !this.locks[key] };
			this.render();
		});
	}

	/** Renders the suggestion list, filling it in when the lookup resolves. Failures degrade to the
	 * "nothing close" line: a missing suggestion is never worth an error dialog over a good sketch. */
	private renderSuggestions(card: HTMLElement) {
		card.createDiv({ cls: "pf1e-gm-npc-section-label", text: "Suggested stat blocks" });
		const list = card.createDiv({ cls: "pf1e-gm-npc-suggestions" });
		const paint = (suggestions: Suggestion[]) => {
			list.empty();
			if (suggestions.length === 0) {
				list.createDiv({ cls: "pf1e-gm-npc-suggestion-empty", text: "Nothing close in the vault — write this one by hand." });
				return;
			}
			for (const s of suggestions) {
				const row = list.createDiv({ cls: "pf1e-gm-npc-suggestion" });
				const link = row.createEl("a", {
					cls: "pf1e-gm-npc-suggestion-link",
					text: s.entry.name,
					href: "#",
				});
				link.addEventListener("click", (e) => {
					e.preventDefault();
					void this.app.workspace.openLinkText(s.entry.path, "", true);
					this.close();
				});
				row.createSpan({ cls: "pf1e-gm-npc-suggestion-why", text: ` ${s.why}` });
			}
		};

		if (this.suggestions.length > 0) {
			paint(this.suggestions);
			return;
		}
		list.createDiv({ cls: "pf1e-gm-npc-suggestion-empty", text: "Searching the vault…" });
		const askedAbout = this.npc;
		this.deps
			.getSuggestions?.(askedAbout)
			.then((suggestions) => {
				if (this.npc !== askedAbout) return; // Rerolled while we were scanning.
				this.suggestions = suggestions;
				paint(suggestions);
			})
			.catch(() => paint([]));
	}

	onClose() {
		this.contentEl.empty();
	}
}

function capitalize(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}
