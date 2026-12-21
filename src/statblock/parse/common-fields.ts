/**
 * common-fields.ts
 *
 * Field parsers shared by the YAML and Hero Lab stat-block formats.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js — the code is
 * that bundle's own module, with imports/exports and types restored and no
 * behavioural change.
 */

import { ArmorClass, SavingThrows, Skill } from "../types";
const AC_LINE = /^(\d+)\s*,\s*touch\s*(\d+)\s*,\s*flat-footed\s*(\d+)\s*(?:\((.*)\))?$/i;
export function parseAC(text: string): ArmorClass {
  var _a;
  const m = text.match(AC_LINE);
  if (!m) return { total: 0, touch: 0, flatFooted: 0, breakdown: text };
  return { total: Number(m[1]), touch: Number(m[2]), flatFooted: Number(m[3]), breakdown: ((_a = m[4]) != null ? _a : "").trim() };
}
const SAVES_LINE = /Fort\s*([+-]?\d+).*?Ref\s*([+-]?\d+).*?Will\s*([+-]?\d+)/i;
export function parseSaves(text: string, notes?: string): SavingThrows {
  const m = text.match(SAVES_LINE);
  if (!m) return { fort: 0, ref: 0, will: 0, notes };
  return { fort: Number(m[1]), ref: Number(m[2]), will: Number(m[3]), notes };
}
const SKILL_LINE = /^(.*?)\s+([+-]\d+)\s*(?:\((.+)\))?$/;
export function parseSkillLine(item: string): Skill {
  var _a;
  const m = item.match(SKILL_LINE);
  if (!m) return { name: item, modifier: 0 };
  const note = (_a = m[3]) == null ? undefined : _a.trim();
  return note ? { name: m[1].trim(), modifier: Number(m[2]), note } : { name: m[1].trim(), modifier: Number(m[2]) };
}
export function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
export function parseFeetFromText(text?: string): number | undefined {
  if (!text) return undefined;
  const m = text.match(/^(\d+)/);
  return m ? Number(m[1]) : undefined;
}
