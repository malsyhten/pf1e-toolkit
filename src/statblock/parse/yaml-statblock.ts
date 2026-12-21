/**
 * yaml-statblock.ts
 *
 * Parses the vault's ```statblock YAML dialect into a StatBlock.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js — the code is
 * that bundle's own module, with imports/exports and types restored and no
 * behavioural change.
 */

import { load } from "js-yaml";

import { AbilityScores, Ecology, NamedBlock, ParseOptions, Skill, Speed, StatBlock } from "../types";
import { parseAttackRoutines } from "./attack-routine";
import { parseAC, parseFeetFromText, parseSaves, parseSkillLine, slugify } from "./common-fields";
import { parseAbilityScore, parseValueWithNote, splitTopLevel } from "./text-utils";
const SCALAR_LINE = /^(\s*(?:-\s+)?[A-Za-z_][\w-]*):[ \t]+(.+)$/;
const KNOWN_KEYS = new Set([
  "layout",
  "source",
  "sources",
  "Monster_CR",
  "name",
  "Monster_XP",
  "race",
  "class",
  "alignment",
  "size",
  "type",
  "subtype",
  "INI",
  "perception",
  "senses",
  "aura",
  "AC",
  "HP",
  "hit_dice",
  "saves",
  "saves_other",
  "skills",
  "speed",
  "melee",
  "ranged",
  "space",
  "reach",
  "special_attacks",
  "spell-like_abilities",
  "known_spells",
  "spells_prepared",
  "tactics",
  "pf1e_stats",
  "BAB",
  "CMB",
  "CMD",
  "feats",
  "battlestats",
  "racial_modifiers",
  "languages",
  "special_qualities",
  "battleequipment",
  "ecology",
  "special_abilities",
  "desc_short",
  "desc",
  "immune",
  "resist",
  "DR",
  "defensive_abilities",
  "SR",
  "weak",
  "gear",
  "HP_extra",
  "psychic_magic"
]);
const LIST_ITEM = /^\s*-\s/;
const KEY_LINE = /^\s*([A-Za-z_][\w-]*):(\s|$)/;
function isKnownKeyLine(line: string): boolean {
  const m = line.match(KEY_LINE);
  return m !== null && KNOWN_KEYS.has(m[1]);
}
export function joinWrappedContinuations(text: string): string {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || LIST_ITEM.test(line) || isKnownKeyLine(line) || out.length === 0) {
      out.push(line);
      continue;
    }
    while (out.length > 0 && out[out.length - 1].trim() === "") out.pop();
    if (out.length > 0) out[out.length - 1] = `${out[out.length - 1].replace(/\s+$/, "")} ${trimmed}`;
    else out.push(line);
  }
  return out.join("\n");
}
export function stripControlCharacters(text: string): string {
  return text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, "");
}
export function sanitizeYaml(text: string): string {
  return text.split(/\r?\n/).map((line: string) => {
    const m = line.match(SCALAR_LINE);
    if (!m) return line;
    const [, keyPart, value] = m;
    if (/^[\[{"'|>&*!]/.test(value)) return line;
    if (!value.includes(": ") && !value.endsWith(":") && !/\s#/.test(value)) return line;
    const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `${keyPart}: "${escaped}"`;
  }).join("\n");
}
/** The dialect-handling half of parsing: control characters stripped, wrapped lines rejoined,
 * bare scalars quoted, then js-yaml with `json: true` (duplicate keys must not throw — several real
 * stat blocks repeat `spells_prepared:`/`special_abilities:` on purpose, and strict mode would drop
 * the whole block from rendering *and* from encounter lookup).
 *
 * Exported since phase 3 (2026-09-11): the encounter tracker reads a handful of raw fields straight
 * off this record, which is what let its own copy of this dialect code be deleted. */
export function parseYamlStatblockRecord(source: string): Record<string, unknown> | undefined {
  let data: unknown;
  try {
    data = load(sanitizeYaml(joinWrappedContinuations(stripControlCharacters(source))), { json: true });
  } catch {
    return undefined;
  }
  if (!data || typeof data !== "object") return undefined;
  return data as Record<string, unknown>;
}

export function parseYamlStatblockSource(source: string, opts: ParseOptions = {}): StatBlock | undefined {
  const record = parseYamlStatblockRecord(source);
  if (!record) return undefined;
  return mapYamlToStatBlock(record, asString(record.desc_short), opts);
}
function mapYamlToStatBlock(data: Record<string, unknown>, description: string | undefined, opts: ParseOptions): StatBlock {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q;
  const name = (_a = asString(data.name)) != null ? _a : "";
  const abilityScores = parseAbilityScores(data.pf1e_stats);
  return {
    id: slugify(name) || slugify((_b = opts.file) != null ? _b : "unknown"),
    source: {
      format: "bestiary-markdown",
      file: opts.file,
      book: buildSourceBook(data)
    },
    name,
    cr: (_c = asString(data.Monster_CR)) != null ? _c : "",
    xp: (_d = asNumber(data.Monster_XP)) != null ? _d : 0,
    race: asString(data.race),
    class: asString(data.class),
    alignment: (_e = asString(data.alignment)) != null ? _e : "N",
    size: (_f = asString(data.size)) != null ? _f : "Medium",
    type: (_g = asString(data.type)) != null ? _g : "",
    subtypes: splitListField(stripOuterParens(data.subtype)),
    init: (_h = asNumber(data.INI)) != null ? _h : 0,
    senses: splitListField(data.senses),
    aura: asString(data.aura),
    perception: (_i = asNumber(data.perception)) != null ? _i : 0,
    defense: {
      ac: parseAC((_j = asString(data.AC)) != null ? _j : ""),
      hp: {
        total: (_k = asNumber(data.HP)) != null ? _k : 0,
        hitDice: (_l = asString(data.hit_dice)) != null ? _l : "",
        notes: asString(data.HP_extra)
      },
      saves: parseSaves((_m = asString(data.saves)) != null ? _m : "", asString(data.saves_other)),
      defensiveAbilities: splitListField(data.defensive_abilities),
      dr: asString(data.DR),
      immune: splitListField(data.immune),
      resist: splitListField(data.resist),
      sr: parseValueWithNote(data.SR),
      weaknesses: splitListField(data.weak)
    },
    offense: {
      speed: parseSpeed(data.speed),
      melee: parseAttackRoutines(asString(data.melee)),
      ranged: parseAttackRoutines(asString(data.ranged)),
      space: parseFeetFromText(asString(data.space)),
      reach: parseFeetFromText(asString(data.reach)),
      specialAttacks: splitListField(data.special_attacks),
      spellLikeAbilities: mapSpellBlocks(data["spell-like_abilities"]),
      knownSpells: mapSpellBlocks(data.known_spells),
      spellsPrepared: mapSpellBlocks(data.spells_prepared)
    },
    statistics: {
      abilityScores,
      baseAtk: (_n = asNumber(data.BAB)) != null ? _n : 0,
      cmb: (_o = parseValueWithNote(data.CMB)) != null ? _o : { value: 0 },
      cmd: (_p = parseValueWithNote(data.CMD)) != null ? _p : { value: 0 },
      feats: (_q = splitListField(data.feats)) != null ? _q : [],
      skills: parseSkills(data.skills),
      languages: splitListField(data.languages),
      specialQualities: splitListField(data.special_qualities),
      racialModifiers: joinIfList(data.racial_modifiers),
      gear: mapNamedBlocks(data.gear)
    },
    ecology: mapEcology(data.ecology),
    specialAbilities: mapNamedBlocks(data.special_abilities),
    description,
    rawFields: { melee: asString(data.melee), ranged: asString(data.ranged), cmd: asString(data.CMD) }
  };
}
function asString(input: unknown): string | undefined {
  if (input === undefined || input === null) return undefined;
  const str = String(input).trim();
  return str ? str : undefined;
}
function asNumber(input: unknown): number | undefined {
  if (input === undefined || input === null) return undefined;
  const n = Number(input);
  return Number.isFinite(n) ? n : undefined;
}
function stripOuterParens(input: unknown): string | undefined {
  const str = asString(input);
  if (!str) return undefined;
  return str.replace(/^\((.*)\)$/, "$1");
}
function splitListField(input: unknown): string[] | undefined {
  if (Array.isArray(input)) {
    const items2 = input.map((x: unknown) => String(x).trim()).filter(Boolean);
    return items2.length > 0 ? items2 : undefined;
  }
  const str = asString(input);
  if (!str) return undefined;
  const items = splitTopLevel(str, str.includes(";") ? ";" : ",");
  return items.length > 0 ? items : undefined;
}
function joinIfList(input: unknown): string | undefined {
  if (Array.isArray(input)) {
    const items = input.map((x: unknown) => String(x).trim()).filter(Boolean);
    return items.length > 0 ? items.join(", ") : undefined;
  }
  return asString(input);
}
function parseAbilityScores(input: unknown): AbilityScores {
  const arr = Array.isArray(input) ? input : [];
  const [str, dex, con, int, wis, cha] = [0, 1, 2, 3, 4, 5].map((i: number) => parseAbilityScore(arr[i]));
  return { str, dex, con, int, wis, cha };
}
function parseSpeed(input: unknown): Speed {
  var _a;
  const raw = ((_a = asString(input)) != null ? _a : "").replace(/\s+/g, " ").trim();
  const m = raw.match(/^(\d+)\s*ft/i);
  return { base: m ? Number(m[1]) : 0, raw };
}
function parseSkills(input: unknown): Skill[] {
  var _a;
  const items = (_a = splitListField(input)) != null ? _a : [];
  return items.map(parseSkillLine);
}
function mapNamedBlocks(input: unknown): NamedBlock[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const blocks = input.map((item: unknown) => {
    var _a, _b;
    const record = item as Record<string, unknown> | undefined;
    return { name: (_a = asString(record == null ? undefined : record.name)) != null ? _a : "", text: (_b = asString(record == null ? undefined : record.desc)) != null ? _b : "" };
  }).filter((b) => b.name || b.text);
  return blocks.length > 0 ? blocks : undefined;
}
/** Spell fields come as the usual `- name/desc` list, or (hand-written blocks) as one Hero Lab-style
 * string: `[Sorcerer Spells Known] (CL 2nd; ...) 1st (5/day)—mage armor; 0 (at will)—...; Bloodline Psychic`.
 * The string form is split into the same blocks the list form yields — a nameless `(CL ...)` preamble,
 * then `level—spells` — so both render and resolve identically. */
const SPELL_HEADER = /^(.*?(?:Spell-Like Abilities|Spells Known|Spells Prepared))?\s*(\((?:CL|caster level)[^)]*\))\s*(.*)$/i;
function mapSpellBlocks(input: unknown): NamedBlock[] | undefined {
  if (Array.isArray(input)) return mapNamedBlocks(input);
  const str = asString(input);
  if (!str) return undefined;
  const blocks: NamedBlock[] = [];
  splitTopLevel(str, ";").forEach((segment: string, i: number) => {
    const header = segment.match(SPELL_HEADER);
    if (header && (i === 0 || header[1])) {
      // The leading label is implied by the field; a mid-string one (e.g. "Bloodline Spell-Like Abilities") is kept.
      blocks.push(i === 0 ? { name: "", text: header[2] } : { name: header[1].trim(), text: header[2] });
      segment = header[3].trim();
      if (!segment) return;
    }
    const dash = segment.indexOf("—");
    if (dash >= 0) {
      blocks.push({ name: segment.slice(0, dash).trim(), text: segment.slice(dash + 1).trim() });
    } else {
      // "Bloodline Psychic", "Domains Death, Evil" — label word, then its value (matches the list form's `name: bloodline`).
      const m = segment.match(/^(\S+)\s+(.*)$/);
      blocks.push(m ? { name: m[1], text: m[2] } : { name: "", text: segment });
    }
  });
  return blocks.length > 0 ? blocks : undefined;
}
function mapEcology(input: unknown): Ecology | undefined {
  var _a;
  if (!Array.isArray(input)) return undefined;
  const eco: Ecology = {};
  for (const item of input as unknown[]) {
    const record = item as Record<string, unknown> | undefined;
    const label = ((_a = asString(record == null ? undefined : record.name)) != null ? _a : "").toLowerCase();
    const desc = asString(record == null ? undefined : record.desc);
    if (!desc) continue;
    if (label.startsWith("environ")) eco.environment = desc;
    else if (label.startsWith("organis") || label.startsWith("organiz")) eco.organization = desc;
    else if (label.startsWith("treasure")) eco.treasure = desc;
  }
  return Object.keys(eco).length > 0 ? eco : undefined;
}
function buildSourceBook(data: Record<string, unknown>): string | undefined {
  const primary = asString(data.source);
  if (primary) return primary;
  const sources = (Array.isArray(data.sources) ? data.sources : []) as Record<string, unknown>[];
  const first = sources[0];
  if (!first) return undefined;
  const name = asString(first.name);
  const page = asString(first.desc);
  if (!name) return undefined;
  return page ? `${name}, pg. ${page}` : name;
}
