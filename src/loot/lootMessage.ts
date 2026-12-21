/**
 * lootMessage.ts
 *
 * Everything the players can read is built here, and only here. The rule: an
 * item's `real` and `value` appear only once revealed, and `dc` and `notes`
 * never appear at all.
 */
import { LootConfig, LootItem } from "./lootConfig";
import { LootState, isAppraised, isIdentified } from "./lootState";

/** What the players currently call this item. */
export function publicName(state: LootState, item: LootItem): string {
	if (isIdentified(state, item)) return item.real;
	return item.seen ?? "Unidentified item";
}

export function buildLootText(config: LootConfig, state: LootState): string {
	return config.items
		.map((item) => {
			const identified = isIdentified(state, item);
			const name = publicName(state, item);
			const was = identified && !item.known && item.seen ? ` (${item.seen})` : "";
			const label = identified ? `${item.known ? "▫️" : "✨"} **${name}**${was}` : `❓ ${name}`;
			if (isAppraised(state, item)) return item.value ? `${label} — ${item.value}` : label;
			return `${label} — *value unknown*`;
		})
		.join("\n");
}

export function identifiedMessage(item: LootItem): string {
	return `✨ **Identified!** ${item.seen ?? "Unidentified item"} → **${item.real}**`;
}

export function appraisedMessage(state: LootState, item: LootItem): string {
	return `💰 **Appraised!** ${publicName(state, item)} — **${item.value ?? "value unknown"}**`;
}
