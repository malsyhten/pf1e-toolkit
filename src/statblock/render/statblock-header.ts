/**
 * statblock-header.ts
 *
 * The header: name/CR line, descriptor, and the AC/HP/save box row.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js. Rebuilt
 * 2026-12-20 to create elements directly instead of an HTML string, with the
 * same tags, classes and attributes, so styles.css and the click wiring in
 * feature.ts are unchanged.
 */

import { StatBlock } from "../types";

export function renderStatBlockHeader(parent: HTMLElement, sb: StatBlock): void {
  const typeLine = [sb.alignment, sb.size, sb.type].filter(Boolean).join(" ") + subtypeSuffix(sb.subtypes);
  const descriptor = [`XP ${sb.xp.toLocaleString("en-US")}`, [sb.race, sb.class].filter(Boolean).join(" "), typeLine].filter(Boolean).join("; ");

  const header = parent.createDiv({ cls: "pf1e-statblock-header" });
  const nameRow = header.createDiv({ cls: "pf1e-statblock-name-row" });
  nameRow.createSpan({ cls: "pf1e-statblock-name", text: sb.name });
  nameRow.createSpan({ cls: "pf1e-statblock-cr", text: `CR ${sb.cr}` });
  if (descriptor) header.createDiv({ cls: "pf1e-statblock-descriptor", text: descriptor });

  const row = parent.createDiv({ cls: "pf1e-statblock-box-row" });
  const acGroup = row.createDiv({ cls: "pf1e-statblock-box-group" });
  box(acGroup, "AC", String(sb.defense.ac.total));
  box(acGroup, "Touch", String(sb.defense.ac.touch));
  box(acGroup, "Flat", String(sb.defense.ac.flatFooted));
  box(row, "HP", String(sb.defense.hp.total));
  box(row, "Init", signed2(sb.init));
  box(row, "Perc", signed2(sb.perception));
  const savesGroup = row.createDiv({ cls: "pf1e-statblock-box-group" });
  saveBox(savesGroup, "Fort", sb.defense.saves.fort, "Fortitude", sb.name);
  saveBox(savesGroup, "Ref", sb.defense.saves.ref, "Reflex", sb.name);
  saveBox(savesGroup, "Will", sb.defense.saves.will, "Will", sb.name);

  const senses = [
    sb.senses && sb.senses.length > 0 ? `Senses ${sb.senses.join(", ")}` : undefined,
    sb.aura ? `Aura ${sb.aura}` : undefined
  ].filter(Boolean).join("; ");
  if (senses) parent.createDiv({ cls: "pf1e-statblock-senses", text: senses });
}

function box(parent: HTMLElement, label: string, value: string): void {
  const el = parent.createDiv({ cls: "pf1e-statblock-box" });
  el.createSpan({ cls: "pf1e-statblock-box-label", text: label });
  el.createSpan({ cls: "pf1e-statblock-box-value", text: value });
}

function saveBox(parent: HTMLElement, label: string, mod: number, saveName: string, creatureName: string): void {
  const el = parent.createEl("button", {
    cls: "pf1e-statblock-box pf1e-statblock-box-save-clickable",
    attr: {
      type: "button",
      "data-save-name": saveName,
      "data-save-mod": String(mod),
      "data-creature": creatureName,
      title: `Roll ${saveName} save and post to Discord`,
    },
  });
  el.createSpan({ cls: "pf1e-statblock-box-label", text: label });
  el.createSpan({ cls: "pf1e-statblock-box-value", text: signed2(mod) });
}

function subtypeSuffix(subtypes: string[] | undefined): string {
  return subtypes && subtypes.length > 0 ? ` (${subtypes.join(", ")})` : "";
}

function signed2(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}
