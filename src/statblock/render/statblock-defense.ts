/**
 * statblock-defense.ts
 *
 * The Defense section: DR/immunities/resistances tags and notes.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js. Rebuilt
 * 2026-12-20 to create elements directly instead of an HTML string, with the
 * same tags and classes.
 */

import { StatBlock } from "../types";

export function renderDefense(parent: HTMLElement, sb: StatBlock): void {
  const { ac, hp, saves, defensiveAbilities, dr, immune, resist, sr, weaknesses } = sb.defense;
  const tags: [string, string][] = [
    ...(defensiveAbilities ?? []).map((item): [string, string] => ["ability", item]),
    ...splitDr(dr).map((item): [string, string] => ["dr", `DR ${item}`]),
    ...(immune ?? []).map((item): [string, string] => ["immune", `Immune ${item}`]),
    ...(resist ?? []).map((item): [string, string] => ["resist", `Resist ${item}`]),
    ...(sr ? [["sr", `SR ${sr.value}${sr.note ? ` (${sr.note})` : ""}`] as [string, string]] : []),
    ...(weaknesses ?? []).map((item): [string, string] => ["weak", `Weakness ${item}`])
  ];
  const lines = [
    ac.breakdown ? `AC (${ac.breakdown})` : undefined,
    hp.hitDice ? `hp (${hp.hitDice})${hp.notes ? `; ${hp.notes}` : ""}` : undefined,
    saves.notes ? saves.notes : undefined
  ].filter((l): l is string => Boolean(l));
  if (tags.length === 0 && lines.length === 0) return;

  parent.createDiv({ cls: "pf1e-statblock-section-label", text: "Defense" });
  if (tags.length > 0) {
    const row = parent.createDiv({ cls: "pf1e-statblock-tag-row" });
    for (const [kind, text] of tags) row.createSpan({ cls: `pf1e-statblock-tag pf1e-statblock-tag-${kind}`, text });
  }
  for (const line of lines) parent.createDiv({ cls: "pf1e-statblock-defense-line", text: line });
}

function splitDr(dr?: string): string[] {
  return dr ? dr.split(",").map((s: string) => s.trim()).filter(Boolean) : [];
}
