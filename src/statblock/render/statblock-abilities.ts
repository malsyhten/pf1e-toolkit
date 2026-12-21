/**
 * statblock-abilities.ts
 *
 * Special Abilities cards, badged Ex/Su/Sp.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js. Rebuilt
 * 2026-12-20 to create elements directly instead of an HTML string, with the
 * same tags and classes.
 */

import { NamedBlock, StatBlock } from "../types";

const TRAILING_TAG = /\s*\((Ex|Su|Sp)\)\s*$/i;

export function renderSpecialAbilities(parent: HTMLElement, sb: StatBlock): void {
  const abilities = sb.specialAbilities;
  if (!abilities || abilities.length === 0) return;
  parent.createDiv({ cls: "pf1e-statblock-section-label", text: "Special Abilities" });
  const list = parent.createDiv({ cls: "pf1e-statblock-ability-list" });
  for (const ability of abilities) renderAbilityCard(list, ability);
}

function renderAbilityCard(parent: HTMLElement, ability: NamedBlock): void {
  const tagMatch = ability.name.match(TRAILING_TAG);
  const tag = tagMatch?.[1]?.toLowerCase();
  const name = tagMatch ? ability.name.slice(0, tagMatch.index).trim() : ability.name;
  const card = parent.createDiv({ cls: tag ? `pf1e-statblock-ability pf1e-statblock-ability-${tag}` : "pf1e-statblock-ability" });
  const nameEl = card.createDiv({ cls: "pf1e-statblock-ability-name", text: name });
  if (tag) nameEl.createSpan({ cls: `pf1e-statblock-ability-badge pf1e-statblock-ability-badge-${tag}`, text: tag });
  if (ability.text) card.createDiv({ cls: "pf1e-statblock-ability-text", text: ability.text });
}
