/**
 * attack-routine.ts
 *
 * Splits a `melee:`/`ranged:` line into routines ("X or Y") and individual attacks.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js — the code is
 * that bundle's own module, with imports/exports and types restored and no
 * behavioural change.
 */

import { Attack, AttackRoutine } from "../types";
import { splitTopLevel } from "./text-utils";

const ATTACK_BONUS = /^(.*?)\s+((?:[+-]\d+)(?:\/[+-]\d+)*(?:\s+touch)?)\s*$/i;
export function parseAttack(chunk: string): Attack | undefined {
  const trimmed = chunk.trim();
  if (!trimmed) return undefined;
  let header = trimmed;
  let damage = "";
  if (trimmed.endsWith(")")) {
    let depth = 0;
    let openIdx = -1;
    for (let i = trimmed.length - 1; i >= 0; i--) {
      const ch = trimmed[i];
      if (ch === ")") depth++;
      else if (ch === "(") {
        depth--;
        if (depth === 0) {
          openIdx = i;
          break;
        }
      }
    }
    if (openIdx >= 0) {
      header = trimmed.slice(0, openIdx).trim();
      damage = trimmed.slice(openIdx + 1, trimmed.length - 1).trim();
    }
  }
  const bonusMatch = header.match(ATTACK_BONUS);
  if (!bonusMatch) {
    return { name: header, attackBonus: "", damage };
  }
  return { name: bonusMatch[1].trim(), attackBonus: bonusMatch[2].trim(), damage };
}
export function parseAttackRoutines(raw?: string): AttackRoutine[] | undefined {
  if (!raw || !raw.trim()) return undefined;
  const routineTexts = splitTopLevel(raw.trim(), " or ");
  const routines: AttackRoutine[] = [];
  routineTexts.forEach((text, i) => {
    const attacks = splitTopLevel(text, ",").map(parseAttack).filter((a): a is Attack => a !== undefined);
    if (attacks.length === 0) return;
    routines.push(i === 0 ? { attacks } : { attacks, note: "or" });
  });
  return routines.length > 0 ? routines : undefined;
}
