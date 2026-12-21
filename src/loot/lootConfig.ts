/**
 * lootConfig.ts
 *
 * Parses a ```loot code block's YAML. The block is the GM's design of the
 * package; what has been revealed at the table is session state (lootState.ts).
 *
 * Anything that would make the block unsafe or ambiguous to post is collected
 * in `errors`, which the view shows and which disable posting.
 */
import { load } from "js-yaml";

export interface LootItem {
	/** Stable id for saved state: built from the real name, so editing other fields keeps the reveal. */
	id: string;
	/** What the players see before identifying it. */
	seen: string | null;
	real: string;
	value: string | null;
	dc: string | null;
	notes: string | null;
	/** Needs no identifying: name and value are public from the start. */
	known: boolean;
}

export interface LootConfig {
	name: string;
	items: LootItem[];
	errors: string[];
}

function text(v: unknown): string | null {
	if (typeof v !== "string" && typeof v !== "number") return null;
	return String(v).replace(/\s+/g, " ").trim() || null;
}

/** A bare number is gold: 2200 -> "2,200 gp". Anything else is kept as typed. */
function price(v: unknown): string | null {
	const t = text(v);
	if (t === null) return null;
	return /^\d+(\.\d+)?$/.test(t) ? `${Number(t).toLocaleString("en-US")} gp` : t;
}

export function parseLootConfig(source: string): LootConfig {
	const errors: string[] = [];
	let data: unknown = null;
	try {
		data = load(source);
	} catch (e) {
		const reason = e instanceof Error ? e.message.split("\n")[0] : String(e);
		errors.push(`Couldn't read this block: ${reason}. If a line has a colon inside it, put the text in "quotes".`);
		return { name: "Loot", items: [], errors };
	}
	const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
	const name = text(d.name);
	if (!name) errors.push("Add a name: line, so this package's post can be told apart from others in the note.");

	const items: LootItem[] = [];
	const seenIds = new Map<string, number>();
	const rawItems = Array.isArray(d.items) ? d.items : [];
	if (rawItems.length === 0) errors.push("Add at least one entry under items:.");
	rawItems.forEach((raw, i) => {
		const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
		const real = text(r.real);
		if (!real) {
			errors.push(`Item ${i + 1} needs a real: name.`);
			return;
		}
		const base = real.toLowerCase();
		const nth = (seenIds.get(base) ?? 0) + 1;
		seenIds.set(base, nth);
		items.push({
			id: nth === 1 ? base : `${base}#${nth}`,
			seen: text(r.seen),
			real,
			value: price(r.value),
			dc: text(r.dc),
			notes: text(r.notes),
			known: r.known === true || /^(yes|true)$/i.test(text(r.known) ?? ""),
		});
	});
	return { name: name ?? "Loot", items, errors };
}
