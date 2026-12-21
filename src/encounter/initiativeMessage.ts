/**
 * initiativeMessage.ts
 *
 * Formats the current turn order to match the Mathfinder Discord bot's own
 * `/party initiative` message style (see `mathfinder/bot.py`'s
 * `party_initiative` command) — same "**Initiative order:**" header and
 * numbered `**name** — **total**` lines — so a GM copy-pasting this into
 * the channel is indistinguishable from a bot roll. The roll itself always
 * happens here in Obsidian, not in Mathfinder; this only mimics the look.
 *
 * Monsters flagged `nameHidden` in state (see combatState.ts) show as
 * "Enemy N" instead of their real name — N is that monster's 1-based
 * position among *all* monsters in the order, so it doesn't shift just
 * because some other monster's hidden flag changes.
 *
 * Combatants actually rolled this session (see `rollMissingInitiative`)
 * also get the `d20 (roll) + mod` breakdown, same as Mathfinder's own
 * message — a manually-typed or carried-over value has no breakdown to
 * show, since it wasn't rolled here.
 */
import { Combatant } from "./combatant";
import { EncounterState } from "./combatState";

export function buildInitiativeMessage(order: Combatant[], state: EncounterState): string {
	let monsterNumber = 0;
	const lines = order.map((c, i) => {
		const cs = state.combatants[c.id];
		const initText = cs?.initiative !== null && cs?.initiative !== undefined ? String(cs.initiative) : "—";
		const breakdown = cs?.initiativeRoll ? `  (\`d20 (${cs.initiativeRoll.d20}) + ${cs.initiativeRoll.mod}\`)` : "";

		let displayName = c.name;
		if (c.kind === "monster") {
			monsterNumber += 1;
			if (cs?.nameHidden) displayName = `Enemy ${monsterNumber}`;
		}
		return `${i + 1}. **${displayName}** — **${initText}**${breakdown}`;
	});

	return ["**Initiative order:**", ...lines].join("\n");
}
