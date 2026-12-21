/**
 * hpOverride.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-party-hud plugin (phase 2 of the
 * merge), unchanged apart from import paths.
 */
import { CharacterStats } from "../shared/heroLab";

/** Small seam so partyHud.ts/characterSheet.ts don't need to import the whole Plugin class. */
export interface HpOverrideController {
	get(name: string): number | null;
	set(name: string, value: number): void;
}

export function resolveCurrentHp(c: CharacterStats, controller: HpOverrideController): number | null {
	const override = controller.get(c.name);
	if (override !== null) return override;
	return c.hpCurrent ?? c.hpMax;
}

/**
 * Builds a small `<input type=number>` bound to a character's current HP.
 * Committing (blur/Enter) persists the value via the controller and calls onChange
 * so the caller can update any dependent UI (e.g. a health bar's width/color).
 */
export function createHpInput(
	parent: HTMLElement,
	name: string,
	controller: HpOverrideController,
	current: number,
	onChange: (value: number) => void,
	cls: string
): HTMLInputElement {
	const input = parent.createEl("input", { cls, attr: { type: "number" } });
	input.value = String(current);
	const commit = () => {
		const parsed = Number(input.value);
		const value = Number.isFinite(parsed) ? Math.trunc(parsed) : current;
		input.value = String(value);
		controller.set(name, value);
		onChange(value);
	};
	input.addEventListener("change", commit);
	input.addEventListener("keydown", (e) => {
		if (e.key === "Enter") {
			e.preventDefault();
			input.blur();
		}
	});
	// Don't let a click into the field bubble up to anything that toggles/collapses the card.
	input.addEventListener("click", (e) => e.stopPropagation());
	return input;
}
