/**
 * statblock-attacks.ts
 *
 * Melee/ranged attack chips, each rolling its attack and posting it to Discord.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js. Rebuilt
 * 2026-12-20 to create elements directly instead of an HTML string, with the
 * same tags, classes and data attributes that feature.ts wires up.
 */

import { Attack, AttackRoutine, StatBlock } from "../types";

/** Returns whether anything was drawn. */
export function renderAttacks(parent: HTMLElement, sb: StatBlock): boolean {
  const { melee, ranged } = sb.offense;
  if (!melee && !ranged) return false;
  if (melee) group(parent, "Melee", melee, "melee", sb.name);
  if (ranged) group(parent, "Ranged", ranged, "ranged", sb.name);
  return true;
}

function group(parent: HTMLElement, label: string, routines: AttackRoutine[], kind: string, creatureName: string): void {
  parent.createDiv({ cls: "pf1e-statblock-section-label", text: label });
  const row = parent.createDiv({ cls: `pf1e-statblock-chip-row pf1e-statblock-chip-row-${kind}` });
  routines.forEach((routine: AttackRoutine, i: number) => {
    if (i > 0) row.createSpan({ cls: "pf1e-statblock-attack-or", text: "or" });
    for (const attack of routine.attacks) chip(row, attack, creatureName);
  });
}

function chip(parent: HTMLElement, attack: Attack, creatureName: string): void {
  const line = attackLine(attack);
  const el = line
    ? parent.createEl("button", {
        cls: "pf1e-statblock-chip pf1e-statblock-chip-clickable",
        attr: {
          type: "button",
          title: `Roll ${attack.name} attack and damage, and post to Discord`,
          "data-attack": line,
          "data-creature": creatureName,
        },
      })
    : parent.createSpan({ cls: "pf1e-statblock-chip" });
  // Parts are separated by a plain space, as the string version joined them.
  el.createSpan({ cls: "pf1e-statblock-chip-name", text: attack.name });
  if (attack.attackBonus) {
    el.appendText(" ");
    el.createSpan({ cls: "pf1e-statblock-chip-bonus", text: attack.attackBonus });
  }
  if (attack.damage) {
    el.appendText(" ");
    el.createSpan({ cls: "pf1e-statblock-chip-damage", text: `(${attack.damage})` });
  }
}

/** The entry re-joined as one stat-block attack line ("2 slams +9 (1d6+4 plus grab)") for
 * `parseWeapon`, which needs the crit range and riders the structured `Attack` split keeps in `damage`. */
function attackLine(attack: Attack): string | undefined {
  if (!attack.attackBonus || !attack.damage) return undefined;
  return `${attack.name} ${attack.attackBonus} (${attack.damage})`.trim() || undefined;
}
