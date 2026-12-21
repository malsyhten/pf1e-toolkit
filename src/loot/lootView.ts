/** GM-side rendering of a ```loot block: every secret is visible here, with what the players know beside it. */
import { LootConfig } from "./lootConfig";
import { LootState, isAppraised, isIdentified } from "./lootState";
import { buildLootText } from "./lootMessage";

export interface LootViewCallbacks {
	busy: boolean;
	post(): void;
	identify(itemId: string): void;
	appraise(itemId: string): void;
	hide(itemId: string): void;
}

export function renderLoot(el: HTMLElement, config: LootConfig, state: LootState, cb: LootViewCallbacks): void {
	el.empty();
	// Shares .pf1e-encounter for the palette: the token block in styles.css is generated, so it can't list this root.
	const root = el.createDiv({ cls: "pf1e-encounter pf1e-loot" });
	const header = root.createDiv({ cls: "pf1e-encounter-header" });
	header.createEl("h3", { text: config.name });

	const blocked = config.errors.length > 0;
	const posted = state.messageId !== null;
	const stale = posted && state.postedText !== buildLootText(config, state);
	header.createSpan({
		cls: `pf1e-loot-status${stale ? " is-stale" : ""}`,
		text: stale ? "Discord post is out of date" : posted ? "Discord post is up to date" : "Not posted",
	});
	if (!posted || stale) {
		const btn = header.createEl("button", { text: posted ? "Update post" : "Post to Discord" });
		btn.disabled = cb.busy || blocked;
		btn.addEventListener("click", () => cb.post());
	}

	for (const error of config.errors) root.createDiv({ cls: "pf1e-loot-error", text: error });

	const table = root.createDiv({ cls: "pf1e-encounter-table" });
	for (const item of config.items) {
		const identified = isIdentified(state, item);
		const appraised = isAppraised(state, item);
		const row = table.createDiv({ cls: "pf1e-encounter-row pf1e-loot-row" });

		const main = row.createDiv({ cls: "pf1e-loot-main" });
		const title = main.createDiv({ cls: "pf1e-loot-title" });
		title.createSpan({ cls: "pf1e-loot-real", text: item.real });
		if (item.value) title.createSpan({ cls: "pf1e-loot-value", text: item.value });
		if (item.dc) title.createSpan({ cls: "pf1e-loot-dc", text: `DC ${item.dc}` });
		if (!item.known) {
			main.createDiv({ cls: "pf1e-loot-seen", text: `Players see: ${item.seen ?? "Unidentified item"}` });
		}
		if (item.notes) main.createDiv({ cls: "pf1e-loot-notes", text: item.notes });

		const side = row.createDiv({ cls: "pf1e-loot-side" });
		if (item.known) {
			side.createSpan({ cls: "pf1e-loot-revealed", text: "Known" });
			continue;
		}
		const action = (text: string, run: () => void) => {
			const btn = side.createEl("button", { text });
			btn.disabled = cb.busy || blocked;
			btn.addEventListener("click", run);
		};
		if (identified) side.createSpan({ cls: "pf1e-loot-revealed", text: "Identified" });
		else action("Identify", () => cb.identify(item.id));
		if (item.value) {
			if (appraised) side.createSpan({ cls: "pf1e-loot-revealed", text: "Appraised" });
			else action("Appraise", () => cb.appraise(item.id));
		}
		if (identified || appraised) action("Hide again", () => cb.hide(item.id));
	}
}
