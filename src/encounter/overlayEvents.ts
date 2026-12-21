/**
 * overlayEvents.ts
 *
 * Builds the events the OBS dice overlay renders (see
 * `~/code projects/mathfinder-obs-overlay`). Pure -- no I/O here: the view
 * hands the built event to `EncounterCallbacks.emitOverlay`, and `main.ts`
 * does the actual POST, the same split every other outbound message in this
 * plugin uses (roll in the view, send from the plugin).
 *
 * The payload shape is shared with Mathfinder's own `mathfinder/roll_events.py`,
 * so a roll made here and the same roll made through the bot's `/gmattack`
 * animate identically.
 */

export interface OverlayMod {
	label: string;
	value: number;
}

export interface OverlayEvent {
	kind: "attack" | "save" | "check";
	who: string;
	what: string;
	d20: number;
	total: number;
	dc: number | null;
	outcome: "success" | "failure" | null;
	mods: OverlayMod[];
	flag: "crit" | "fumble" | null;
	confirm?: { d20: number; total: number };
}

/** An attack is only worth interrupting the stream for when it threatens or
 * fumbles -- an ordinary swing returns null, which is what stops a Full Attack
 * from queueing one overlay per swing. Mirrors `attack_event()` in the bot's
 * `roll_events.py`. */
export function attackEvent(
	who: string,
	weaponName: string,
	d20: number,
	atkBonus: number,
	total: number,
	critRange: number
): OverlayEvent | null {
	let flag: "crit" | "fumble";
	if (d20 === 1) flag = "fumble";
	else if (d20 >= critRange) flag = "crit";
	else return null;
	return {
		kind: "attack",
		who,
		what: weaponName,
		d20,
		total,
		dc: null,
		outcome: null,
		mods: [{ label: "Attack", value: atkBonus }],
		flag,
	};
}

/** Saves always show. The encounter tracker's save buttons carry no DC (the GM
 * knows the DC, the tracker doesn't), so `dc`/`outcome` stay null and the
 * overlay simply shows the total with no pass/fail banner. */
export function saveEvent(who: string, saveName: string, d20: number, modifier: number, total: number): OverlayEvent {
	return {
		kind: "save",
		who,
		what: `${saveName} Save`,
		d20,
		total,
		dc: null,
		outcome: null,
		mods: [{ label: "Base", value: modifier }],
		flag: null,
	};
}
