/**
 * text-utils.ts
 *
 * Small string helpers shared by the two stat-block parsers.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js — the code is
 * that bundle's own module, with imports/exports and types restored and no
 * behavioural change.
 */

import { ValueWithNote } from "../types";
export function splitTopLevel(input: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth = Math.max(0, depth - 1);
    if (depth === 0 && input.startsWith(separator, i)) {
      parts.push(current.trim());
      current = "";
      i += separator.length;
      continue;
    }
    current += ch;
    i++;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}
export function parseValueWithNote(input: unknown): ValueWithNote | undefined {
  var _a;
  if (input === undefined || input === null) return undefined;
  const str = String(input).trim();
  const match = str.match(/^([+-]?\d+)\s*(?:\((.+)\))?$/);
  if (!match) return undefined;
  const value = Number(match[1]);
  const note = (_a = match[2]) == null ? undefined : _a.trim();
  return note ? { value, note } : { value };
}
export function parseAbilityScore(input: unknown): number | null {
  if (input === "None" || input === null || input === undefined) return null;
  const n = Number(input);
  return Number.isFinite(n) ? n : null;
}
