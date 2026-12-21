/**
 * diceTrayView.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 */
/**
 * diceTrayView.ts
 *
 * The dice tray: a sidebar widget that stays open beside the notes, rather
 * than a modal that has to be summoned per roll. Replaces what the (now
 * disabled) Dice Roller plugin's UI did at the table -- the `randomness`
 * plugin already covers inline `dice:` text in notes, so this deliberately
 * doesn't touch note content at all.
 *
 * Everything here is local: it rolls, it shows the result, it keeps a history.
 * No webhook, no overlay -- unlike PF1e Encounter's buttons, a tray roll is
 * the GM's own business.
 */
import { ItemView, WorkspaceLeaf, setIcon } from "obsidian";
import { rollExpression, RollResult } from "../shared/dice";

export const DICE_VIEW_TYPE = "pf1e-dice-tray";

/** Quick buttons, in the order a GM's hand reaches for them. */
const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100];

/** Named formulas worth one click: ability-score line, and the two "roll twice" cases. */
const PRESETS: { label: string; formula: string; title: string }[] = [
	{ label: "4d6dl1", formula: "4d6dl1", title: "Ability score — 4d6, drop the lowest" },
	{ label: "2d20kh", formula: "2d20kh1", title: "Roll twice, keep the higher" },
	{ label: "2d20kl", formula: "2d20kl1", title: "Roll twice, keep the lower" },
	{ label: "d%", formula: "1d%", title: "Percentile" },
];

export interface HistoryEntry {
	formula: string;
	total: number;
	detail: string;
	natural: number | null;
}

export interface DiceTrayDeps {
	getHistory(): HistoryEntry[];
	setHistory(history: HistoryEntry[]): void;
	getHistoryLimit(): number;
}

export class DiceTrayView extends ItemView {
	private deps: DiceTrayDeps;
	private last: RollResult | null = null;
	private error: string | null = null;
	/** Count and modifier applied to the quick-die buttons (not to the formula box). */
	private count = 1;
	private modifier = 0;
	private formula = "1d20";

	constructor(leaf: WorkspaceLeaf, deps: DiceTrayDeps) {
		super(leaf);
		this.deps = deps;
	}

	getViewType(): string {
		return DICE_VIEW_TYPE;
	}

	getDisplayText(): string {
		return "Dice tray";
	}

	getIcon(): string {
		return "dices";
	}

	async onOpen() {
		this.render();
	}

	/** Rolls and re-renders; a bad formula shows its own message instead of the result panel. */
	private roll(formula: string) {
		try {
			const result = rollExpression(formula);
			this.last = result;
			this.error = null;
			const entry: HistoryEntry = {
				formula: result.formula,
				total: result.total,
				detail: result.detail,
				natural: result.natural,
			};
			this.deps.setHistory([entry, ...this.deps.getHistory()].slice(0, this.deps.getHistoryLimit()));
		} catch (e) {
			this.last = null;
			this.error = e instanceof Error ? e.message : String(e);
		}
		this.render();
	}

	private render() {
		const root = this.contentEl;
		root.empty();
		root.addClass("pf1e-dice-tray");

		this.renderResult(root);
		this.renderFormulaBox(root);
		this.renderSteppers(root);
		this.renderQuickDice(root);
		this.renderPresets(root);
		this.renderHistory(root);
	}

	private renderResult(root: HTMLElement) {
		const panel = root.createDiv({ cls: "pf1e-dice-result" });
		if (this.error) {
			panel.addClass("pf1e-dice-result-error");
			panel.createDiv({ cls: "pf1e-dice-error-text", text: this.error });
			return;
		}
		if (!this.last) {
			panel.createDiv({ cls: "pf1e-dice-result-empty", text: "Roll something." });
			return;
		}

		const total = panel.createDiv({ cls: "pf1e-dice-total", text: String(this.last.total) });
		// A lone d20's natural 20/1 is the one result worth seeing without reading the number.
		if (this.last.natural === 20) total.addClass("pf1e-dice-nat-high");
		else if (this.last.natural === 1) total.addClass("pf1e-dice-nat-low");

		const breakdown = panel.createDiv({ cls: "pf1e-dice-breakdown" });
		this.last.terms.forEach((term, i) => {
			if (i > 0 || term.sign === -1) {
				breakdown.createSpan({ cls: "pf1e-dice-op", text: term.sign === -1 ? "−" : "+" });
			}
			if (!term.rolls) {
				breakdown.createSpan({ cls: "pf1e-dice-const", text: term.text });
				return;
			}
			const group = breakdown.createSpan({ cls: "pf1e-dice-group" });
			group.createSpan({ cls: "pf1e-dice-term-label", text: term.text });
			for (const die of term.rolls) {
				const chip = group.createSpan({
					cls: "pf1e-dice-die" + (die.kept ? "" : " pf1e-dice-die-dropped"),
					text: String(die.value),
				});
				if (die.exploded) chip.addClass("pf1e-dice-die-exploded");
			}
		});

		if (this.last.natural === 20) panel.createDiv({ cls: "pf1e-dice-flare", text: "Natural 20" });
		else if (this.last.natural === 1) panel.createDiv({ cls: "pf1e-dice-flare", text: "Natural 1" });
	}

	private renderFormulaBox(root: HTMLElement) {
		const row = root.createDiv({ cls: "pf1e-dice-formula-row" });
		const input = row.createEl("input", {
			cls: "pf1e-dice-formula-input",
			attr: { type: "text", placeholder: "1d20+5", "aria-label": "Dice formula", value: this.formula },
		});
		input.addEventListener("input", () => {
			this.formula = input.value;
		});
		input.addEventListener("keydown", (e) => {
			if (e.key !== "Enter") return;
			e.preventDefault();
			this.roll(input.value);
		});

		const btn = row.createEl("button", { cls: "mod-cta pf1e-dice-roll-btn", text: "Roll" });
		btn.addEventListener("click", () => this.roll(this.formula));
	}

	private renderSteppers(root: HTMLElement) {
		const row = root.createDiv({ cls: "pf1e-dice-steppers" });
		this.stepper(row, "Dice", () => this.count, (v) => (this.count = Math.max(1, Math.min(100, v))));
		this.stepper(row, "Mod", () => this.modifier, (v) => (this.modifier = Math.max(-99, Math.min(99, v))), true);
	}

	private stepper(
		parent: HTMLElement,
		label: string,
		get: () => number,
		set: (v: number) => void,
		signed = false
	) {
		const wrap = parent.createDiv({ cls: "pf1e-dice-stepper" });
		wrap.createSpan({ cls: "pf1e-dice-stepper-label", text: label });
		const minus = wrap.createEl("button", { cls: "pf1e-dice-stepper-btn", text: "−", attr: { "aria-label": `${label} down` } });
		const value = wrap.createSpan({ cls: "pf1e-dice-stepper-value" });
		const paint = () => {
			const v = get();
			value.setText(signed && v >= 0 ? `+${v}` : String(v));
		};
		const plus = wrap.createEl("button", { cls: "pf1e-dice-stepper-btn", text: "+", attr: { "aria-label": `${label} up` } });
		minus.addEventListener("click", () => {
			set(get() - 1);
			paint();
		});
		plus.addEventListener("click", () => {
			set(get() + 1);
			paint();
		});
		paint();
	}

	/** The quick buttons build their formula from the steppers, and write it into the formula box too
	 * so the roll that just happened is always visible as text and can be edited from there. */
	private quickFormula(sides: number): string {
		const mod = this.modifier === 0 ? "" : this.modifier > 0 ? `+${this.modifier}` : `${this.modifier}`;
		return `${this.count}d${sides}${mod}`;
	}

	private renderQuickDice(root: HTMLElement) {
		const grid = root.createDiv({ cls: "pf1e-dice-quick-grid" });
		for (const sides of QUICK_DICE) {
			const btn = grid.createEl("button", {
				cls: "pf1e-dice-quick-btn",
				text: `d${sides}`,
				attr: { "aria-label": `Roll d${sides}` },
			});
			btn.addEventListener("click", () => {
				this.formula = this.quickFormula(sides);
				this.roll(this.formula);
			});
		}
	}

	private renderPresets(root: HTMLElement) {
		const row = root.createDiv({ cls: "pf1e-dice-presets" });
		for (const preset of PRESETS) {
			const btn = row.createEl("button", {
				cls: "pf1e-dice-preset-btn",
				text: preset.label,
				attr: { title: preset.title, "aria-label": preset.title },
			});
			btn.addEventListener("click", () => {
				this.formula = preset.formula;
				this.roll(preset.formula);
			});
		}
	}

	private renderHistory(root: HTMLElement) {
		const history = this.deps.getHistory();
		const header = root.createDiv({ cls: "pf1e-dice-history-header" });
		header.createSpan({ cls: "pf1e-dice-section-label", text: "History" });
		if (history.length > 0) {
			const clear = header.createEl("button", {
				cls: "pf1e-dice-history-clear",
				attr: { "aria-label": "Clear history", title: "Clear history" },
			});
			setIcon(clear, "trash-2");
			clear.addEventListener("click", () => {
				this.deps.setHistory([]);
				this.render();
			});
		}

		const list = root.createDiv({ cls: "pf1e-dice-history" });
		if (history.length === 0) {
			list.createDiv({ cls: "pf1e-dice-history-empty", text: "Nothing rolled yet." });
			return;
		}
		for (const entry of history) {
			const row = list.createDiv({ cls: "pf1e-dice-history-row" });
			row.createSpan({ cls: "pf1e-dice-history-total", text: String(entry.total) });
			row.createSpan({ cls: "pf1e-dice-history-detail", text: entry.detail });
			// Clicking a past roll rolls that formula again -- the common "again, for the next guard" case.
			const again = row.createEl("button", {
				cls: "pf1e-dice-history-again",
				attr: { "aria-label": `Roll ${entry.formula} again`, title: `Roll ${entry.formula} again` },
			});
			setIcon(again, "rotate-ccw");
			again.addEventListener("click", () => {
				this.formula = entry.formula;
				this.roll(entry.formula);
			});
		}
	}

	async onClose() {
		this.contentEl.empty();
	}
}
