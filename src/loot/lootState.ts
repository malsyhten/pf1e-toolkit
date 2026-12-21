/** Per-package session state, kept in the toolkit's data.json and never written into the note. */
import { LootItem } from "./lootConfig";

export interface LootItemState {
	identified: boolean;
	appraised: boolean;
}

export interface LootState {
	items: Record<string, LootItemState>;
	/** The Discord post this package lives in, or null when it hasn't been posted. */
	messageId: string | null;
	/** Exactly what that post last showed, so the view can tell when it is out of date. */
	postedText: string | null;
}

export function emptyLootState(): LootState {
	return { items: {}, messageId: null, postedText: null };
}

export function isIdentified(state: LootState, item: LootItem): boolean {
	return item.known || state.items[item.id]?.identified === true;
}

export function isAppraised(state: LootState, item: LootItem): boolean {
	return item.known || state.items[item.id]?.appraised === true;
}

export function setRevealed(state: LootState, item: LootItem, change: Partial<LootItemState>): void {
	const current = state.items[item.id] ?? { identified: false, appraised: false };
	state.items[item.id] = { ...current, ...change };
}
