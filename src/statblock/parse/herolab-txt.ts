/**
 * herolab-txt.ts
 *
 * Parses a Hero Lab plain-text export (```herolab) into StatBlocks.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js — the code is
 * that bundle's own module, with imports/exports and types restored and no
 * behavioural change.
 */

import { NamedBlock, ParseOptions, RawFields, StatBlock } from "../types";
import { parseAttackRoutines } from "./attack-routine";
import { parseAC, parseFeetFromText, parseSaves, parseSkillLine, slugify } from "./common-fields";
import { parseAbilityScore, parseValueWithNote, splitTopLevel } from "./text-utils";

const SECTION_TRIPLE = /\n-{5,}[ \t]*\n([^\n]+)\n-{5,}[ \t]*\n/g;
const LONE_DIVIDER = /\n-{5,}[ \t]*\n/;
const SECTION_MARKER = /§SECTION:([^§]+)§/;
export function parseHeroLabText(content: string, opts: ParseOptions = {}): StatBlock[] {
  const normalized = content.replace(/\r\n/g, "\n");
  const marked = normalized.replace(SECTION_TRIPLE, (_match: string, name: string) => `
\xA7SECTION:${name.trim()}\xA7
`);
  const chunks = marked.split(LONE_DIVIDER).map((c: string) => c.trim()).filter(Boolean);
  return chunks.map((chunk: string, i: number) => parseCreatureChunk(chunk, opts, i)).filter((sb): sb is StatBlock => sb !== undefined);
}
function parseCreatureChunk(chunk: string, opts: ParseOptions, index: number): StatBlock | undefined {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const parts = chunk.split(SECTION_MARKER);
  const header = (_b = (_a = parts[0]) == null ? undefined : _a.trim()) != null ? _b : "";
  if (!header) return undefined;
  const sections = new Map();
  for (let i = 1; i < parts.length; i += 2) {
    sections.set(parts[i].trim().toLowerCase(), ((_c = parts[i + 1]) != null ? _c : "").trim());
  }
  const headerFields = parseHeader(header);
  if (!headerFields.name) return undefined;
  return {
    id: slugify(headerFields.name) || slugify(`${(_d = opts.file) != null ? _d : "unknown"}-${index}`),
    source: { format: "herolab-txt", file: opts.file },
    name: headerFields.name,
    cr: headerFields.cr,
    xp: 0,
    race: headerFields.descriptor,
    alignment: headerFields.alignment,
    size: headerFields.size,
    type: headerFields.type,
    subtypes: headerFields.subtypes,
    init: headerFields.init,
    senses: headerFields.senses,
    aura: headerFields.aura,
    perception: headerFields.perception,
    defense: parseDefenseSection((_e = sections.get("defense")) != null ? _e : ""),
    offense: parseOffenseSection((_f = sections.get("offense")) != null ? _f : ""),
    statistics: parseStatisticsSection((_g = sections.get("statistics")) != null ? _g : ""),
    ecology: parseEcologySection((_h = sections.get("ecology")) != null ? _h : ""),
    specialAbilities: parseSpecialAbilitiesSection((_i = sections.get("special abilities")) != null ? _i : ""),
    rawFields: rawFieldsFrom(sections, header)
  };
}

const ENDS_WITH_OR = /\bor$/i;

/** Joins a Melee/Ranged field's lines back into one line. A line ending in "or" is followed by the
 * next option ("... (1d3+6) or" + "unarmed strike ...") and joins with a space, so the " or "
 * separator survives; any other break is a comma between attacks of the same routine. */
function joinAttackLines(lines: string[]): string | undefined {
  if (lines.length === 0) return undefined;
  let out = lines[0];
  for (const line of lines.slice(1)) out += (ENDS_WITH_OR.test(out) ? " " : ", ") + line;
  return out;
}

/** The source strings the encounter tracker re-parses for itself (see RawFields). Extracted with the
 * same patterns pf1e-encounter's own Hero Lab port used before phase 3 deleted it, so the values it
 * reads are unchanged. */
function rawFieldsFrom(sections: Map<string, string>, header: string): RawFields {
  const offense = sections.get("offense") ?? "";
  const defense = sections.get("defense") ?? "";
  const statistics = sections.get("statistics") ?? "";
  const line = (body: string, label: string): string | undefined => {
    const m = new RegExp(`^${label}\\s+(.+)$`, "im").exec(body);
    return m ? m[1].trim() : undefined;
  };
  const cmd = /\bCMD\s+([+-]?\d+(?:\s*\([^)]*\))?)/i.exec(statistics);
  const hp = /^hp\s+(\d+)/im.exec(defense);
  // Fort/Ref/Will can trail into a ";"-separated note ("Fort +5, Ref +7, Will +9; +2 vs poison") --
  // the whole line is safe to hand on, since only the leading numbers are read.
  const saves = /^(Fort\s+[+-]?\d+.*)$/im.exec(defense);
  // Hero Lab wraps a Melee/Ranged line with several options one option per line, each but the last
  // ending in "or" -- the continuation lines belong to the same field.
  const attackField = (label: string): string | undefined => {
    const lines = offense.split("\n").map((l) => l.trim());
    const start = lines.findIndex((l) => new RegExp(`^${label}\\s+\\S`, "i").test(l));
    if (start < 0) return undefined;
    const collected = [lines[start].replace(new RegExp(`^${label}\\s+`, "i"), "")];
    for (let i = start + 1; i < lines.length && ENDS_WITH_OR.test(collected[collected.length - 1]); i++) {
      if (lines[i]) collected.push(lines[i]);
    }
    return joinAttackLines(collected);
  };
  return {
    melee: attackField("Melee"),
    ranged: attackField("Ranged"),
    cmd: cmd ? cmd[1].trim() : undefined,
    header,
    acLine: line(defense, "AC"),
    hpLine: hp ? hp[1] : undefined,
    savesLine: saves ? saves[1] : undefined,
  };
}
const SIZES = ["Fine", "Diminutive", "Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan", "Colossal"];
const TYPE_LINE = new RegExp(`^(\\S+)\\s+(${SIZES.join("|")})\\s+(.+?)(?:\\s*\\(([^)]*)\\))?$`, "i");
function parseHeader(text: string) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const typeLineIndex = lines.findIndex((l) => TYPE_LINE.test(l));
  const initLineIndex = lines.findIndex((l) => /^Init\b/i.test(l));
  const nameMatch = ((_a = lines[0]) != null ? _a : "").match(/^(.*?)\s+CR\s+(\S+)\s*$/i);
  const name = (nameMatch ? nameMatch[1] : (_b = lines[0]) != null ? _b : "").trim();
  const cr = nameMatch ? nameMatch[2].trim() : "";
  const descriptorLines = typeLineIndex > 1 ? lines.slice(1, typeLineIndex) : [];
  const descriptor = descriptorLines.length > 0 ? descriptorLines.join(" ") : undefined;
  const typeMatch = typeLineIndex >= 0 ? lines[typeLineIndex].match(TYPE_LINE) : null;
  const alignment = (_c = typeMatch == null ? undefined : typeMatch[1]) != null ? _c : "N";
  const size = (_d = typeMatch == null ? undefined : typeMatch[2]) != null ? _d : "Medium";
  const type = ((_e = typeMatch == null ? undefined : typeMatch[3]) != null ? _e : "").trim();
  const subtypeBlob = typeMatch?.[4];
  const subtypes = subtypeBlob ? splitTopLevel(subtypeBlob, ",").map((s: string) => s.trim()) : undefined;
  const initLine = initLineIndex >= 0 ? lines[initLineIndex] : "";
  const init = Number((_g = (_f = initLine.match(/Init\s*([+-]?\d+)/i)) == null ? undefined : _f[1]) != null ? _g : 0);
  const senses = (_h = initLine.match(/Senses\s+(.*?)\s*;\s*Perception/i)) == null ? undefined : _h[1];
  const aura = (_i = initLine.match(/Aura\s+(.*?)(?:;|$)/i)) == null ? undefined : _i[1];
  const perception = Number((_k = (_j = initLine.match(/Perception\s*([+-]?\d+)/i)) == null ? undefined : _j[1]) != null ? _k : 0);
  return {
    name,
    cr,
    descriptor,
    alignment,
    size,
    type,
    subtypes,
    init,
    senses: senses ? splitTopLevel(senses, ",").map((s) => s.trim()) : undefined,
    aura: aura == null ? undefined : aura.trim(),
    perception
  };
}
function parseDefenseSection(body: string) {
  var _a;
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  let ac = { total: 0, touch: 0, flatFooted: 0, breakdown: "" };
  let hpTotal = 0;
  let hitDice = "";
  const hpNotes = [];
  let fort = 0;
  let ref = 0;
  let will = 0;
  const savesNotes = [];
  const defensiveAbilities = [];
  const drParts = [];
  const immune = [];
  const resist = [];
  const weaknesses = [];
  let sr;
  let sawHp = false;
  let sawSaves = false;
  for (const line of lines) {
    const acMatch = line.match(/^AC\s+(.*)$/i);
    if (acMatch) {
      ac = parseAC(acMatch[1]);
      continue;
    }
    const hpMatch = line.match(/^(?:MAX\s+)?HP\s+(\d+)\s*(?:\(([^)]*)\))?/i);
    if (hpMatch) {
      hpTotal = Number(hpMatch[1]);
      hitDice = (_a = hpMatch[2]) != null ? _a : "";
      const rest = line.slice(hpMatch[0].length).trim();
      if (rest) hpNotes.push(rest);
      sawHp = true;
      continue;
    }
    if (/^Fort\b/i.test(line)) {
      const semiIndex = line.indexOf(";");
      const mainPart = semiIndex >= 0 ? line.slice(0, semiIndex) : line;
      const trailing = semiIndex >= 0 ? line.slice(semiIndex + 1).trim() : "";
      const parsed = parseSaves(mainPart);
      fort = parsed.fort;
      ref = parsed.ref;
      will = parsed.will;
      if (trailing) savesNotes.push(trailing);
      sawSaves = true;
      continue;
    }
    const segments = splitTopLevel(line, ";").map((s) => s.trim()).filter(Boolean);
    let anyRecognized = false;
    for (const seg of segments) {
      const labelMatch = seg.match(/^(Defensive Abilities|DR|Immune|Resistance|Resist|SR|Weaknesses|Weakness)\s+(.+)$/i);
      if (!labelMatch) continue;
      anyRecognized = true;
      const label = labelMatch[1].toLowerCase();
      const value = labelMatch[2].trim();
      const list = () => splitTopLevel(value, ",").map((s) => s.trim());
      if (label === "defensive abilities") defensiveAbilities.push(...list());
      else if (label === "dr") drParts.push(value);
      else if (label === "immune") immune.push(...list());
      else if (label === "resist" || label === "resistance") resist.push(...list());
      else if (label === "sr") sr = parseValueWithNote(value);
      else weaknesses.push(...list());
    }
    if (!anyRecognized) {
      if (sawSaves) savesNotes.push(line);
      else if (sawHp) hpNotes.push(line);
    }
  }
  return {
    ac,
    hp: { total: hpTotal, hitDice, notes: hpNotes.length > 0 ? hpNotes.join("; ") : undefined },
    saves: { fort, ref, will, notes: savesNotes.length > 0 ? savesNotes.join("; ") : undefined },
    defensiveAbilities: defensiveAbilities.length > 0 ? defensiveAbilities : undefined,
    dr: drParts.length > 0 ? drParts.join(", ") : undefined,
    immune: immune.length > 0 ? immune : undefined,
    resist: resist.length > 0 ? resist : undefined,
    sr,
    weaknesses: weaknesses.length > 0 ? weaknesses : undefined
  };
}
type SpellField = "spellLikeAbilities" | "knownSpells" | "spellsPrepared";

const SPELL_FIELD_BY_LABEL: Record<string, SpellField> = {
  "spell-like abilities": "spellLikeAbilities",
  "spells known": "knownSpells",
  "spells prepared": "spellsPrepared"
};
function parseOffenseSection(body: string) {
  var _a, _b, _c, _d, _e;
  const speedRaw = ((_b = (_a = body.match(/Speed\s+([^\n]+)/i)) == null ? undefined : _a[1]) != null ? _b : "").trim().replace(/\s+/g, " ");
  const space = (_c = body.match(/Space\s+(\d+)\s*ft/i)) == null ? undefined : _c[1];
  const reach = (_d = body.match(/Reach\s+(\d+)\s*ft/i)) == null ? undefined : _d[1];
  const meleeLines: string[] = [];
  const rangedLines: string[] = [];
  const specialAttacksLines: string[] = [];
  const spellBlocks: Record<SpellField, NamedBlock[]> = { spellLikeAbilities: [], knownSpells: [], spellsPrepared: [] };
  let mode = "none";
  let spellField: SpellField | undefined;
  let spellGroupName: string | undefined;
  let spellGroupLines: string[] = [];
  const flushSpellGroup = () => {
    if (spellField && spellGroupName) {
      spellBlocks[spellField].push({ name: spellGroupName, text: spellGroupLines.join(", ") });
    }
    spellGroupName = undefined;
    spellGroupLines = [];
  };
  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^Speed\b/i.test(line) || /^Space\b/i.test(line) || /^Reach\b/i.test(line)) {
      flushSpellGroup();
      spellField = undefined;
      mode = "none";
      continue;
    }
    const meleeMatch = line.match(/^Melee\s*(.*)$/i);
    if (meleeMatch) {
      flushSpellGroup();
      spellField = undefined;
      if (meleeMatch[1]) meleeLines.push(meleeMatch[1]);
      mode = "melee";
      continue;
    }
    const rangedMatch = line.match(/^Ranged\s*(.*)$/i);
    if (rangedMatch) {
      flushSpellGroup();
      spellField = undefined;
      if (rangedMatch[1]) rangedLines.push(rangedMatch[1]);
      mode = "ranged";
      continue;
    }
    const specialMatch = line.match(/^Special Attacks\s*(.*)$/i);
    if (specialMatch) {
      flushSpellGroup();
      spellField = undefined;
      if (specialMatch[1]) specialAttacksLines.push(specialMatch[1]);
      mode = "specialAttacks";
      continue;
    }
    const spellHeaderMatch = line.match(/^(?:.*\s)?(Spell-Like Abilities|Spells Known|Spells Prepared)\s*(?:\(([^)]*)\))?\s*$/i);
    if (spellHeaderMatch) {
      flushSpellGroup();
      const field = SPELL_FIELD_BY_LABEL[spellHeaderMatch[1].toLowerCase()];
      spellField = field;
      if (spellHeaderMatch[2]) spellBlocks[field].push({ name: "", text: spellHeaderMatch[2].trim() });
      mode = "none";
      continue;
    }
    if (spellField) {
      const groupMatch = line.match(/^(.+?)—\s*(.*)$/);
      if (groupMatch) {
        flushSpellGroup();
        spellGroupName = groupMatch[1].trim();
        const rest = groupMatch[2].trim();
        if (rest) spellGroupLines.push(rest);
        continue;
      }
      if (spellGroupName) {
        spellGroupLines.push(line);
        continue;
      }
    }
    if (mode === "melee" && /[+-]\d/.test(line)) {
      meleeLines.push(line);
      continue;
    }
    if (mode === "ranged" && /[+-]\d/.test(line)) {
      rangedLines.push(line);
      continue;
    }
    if (mode === "specialAttacks") {
      specialAttacksLines.push(line);
      continue;
    }
    mode = "skip";
    spellField = undefined;
  }
  flushSpellGroup();
  return {
    speed: { base: (_e = parseFeetFromText(speedRaw)) != null ? _e : 0, raw: speedRaw },
    melee: parseAttackRoutines(joinAttackLines(meleeLines)),
    ranged: parseAttackRoutines(joinAttackLines(rangedLines)),
    space: space ? Number(space) : undefined,
    reach: reach ? Number(reach) : undefined,
    specialAttacks: specialAttacksLines.length > 0 ? splitTopLevel(specialAttacksLines.join(", "), ",").map((s) => s.trim()) : undefined,
    spellLikeAbilities: spellBlocks.spellLikeAbilities.length > 0 ? spellBlocks.spellLikeAbilities : undefined,
    knownSpells: spellBlocks.knownSpells.length > 0 ? spellBlocks.knownSpells : undefined,
    spellsPrepared: spellBlocks.spellsPrepared.length > 0 ? spellBlocks.spellsPrepared : undefined
  };
}
function parseStatisticsSection(body: string) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
  const abilityMatch = body.match(
    /Str\s+(\S+),\s*Dex\s+(\S+),\s*Con\s+(\S+),\s*Int\s+(\S+),\s*Wis\s+(\S+),\s*Cha\s+(\S+)/i
  );
  const abilityScores = abilityMatch ? {
    str: parseAbilityScore(abilityMatch[1]),
    dex: parseAbilityScore(abilityMatch[2]),
    con: parseAbilityScore(abilityMatch[3]),
    int: parseAbilityScore(abilityMatch[4]),
    wis: parseAbilityScore(abilityMatch[5]),
    cha: parseAbilityScore(abilityMatch[6])
  } : { str: null, dex: null, con: null, int: null, wis: null, cha: null };
  const baseAtk = Number((_b = (_a = body.match(/Base Atk\s*([+-]?\d+)/i)) == null ? undefined : _a[1]) != null ? _b : 0);
  const cmb = (_d = parseValueWithNote((_c = body.match(/CMB\s*([+-]?\d+(?:\s*\([^)]*\))?)/i)) == null ? undefined : _c[1])) != null ? _d : { value: 0 };
  const cmd = (_f = parseValueWithNote((_e = body.match(/CMD\s*(\d+(?:\s*\([^)]*\))?)/i)) == null ? undefined : _e[1])) != null ? _f : { value: 0 };
  const feats = splitLine((_g = body.match(/Feats\s+([^\n]+)/i)) == null ? undefined : _g[1]);
  const traits = splitLine((_h = body.match(/Traits\s+([^\n]+)/i)) == null ? undefined : _h[1]);
  const languages = splitLine((_i = body.match(/Languages\s+([^\n]+)/i)) == null ? undefined : _i[1]);
  const specialQualities = splitLine((_j = body.match(/(?:^|\n)(?:SQ|Special)\s+([^\n]+)/i)) == null ? undefined : _j[1]);
  const { skills, racialModifiers } = extractSkills(body);
  const gear = extractGear(body);
  return {
    abilityScores,
    baseAtk,
    cmb,
    cmd,
    feats: feats != null ? feats : [],
    traits,
    skills,
    languages,
    specialQualities,
    racialModifiers,
    gear
  };
}
function splitLine(text: string | undefined) {
  if (!text) return undefined;
  const items = splitTopLevel(text, ",").map((s: string) => s.trim()).filter(Boolean);
  return items.length > 0 ? items : undefined;
}
function extractSkills(body: string) {
  const lines = body.split("\n").map((l) => l.trim());
  const skillsLineIndex = lines.findIndex((l) => /^Skills\b/i.test(l));
  if (skillsLineIndex === -1) return { skills: [] };
  const firstLine = lines[skillsLineIndex].replace(/^Skills\s*/i, "").trim();
  const collected = [];
  if (firstLine) {
    collected.push(firstLine);
  } else {
    for (let i = skillsLineIndex + 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      if (!/[+-]\d+\s*(?:\(.+\))?$/.test(line)) break;
      collected.push(line);
    }
  }
  const joined = collected.join(", ");
  const [skillsPart, ...racialParts] = splitTopLevel(joined, ";").map((s) => s.trim());
  const racialModifiers = racialParts.join("; ").replace(/^Racial Modifiers\s*/i, "").trim() || undefined;
  const skills = splitTopLevel(skillsPart != null ? skillsPart : "", ",").map((s) => s.trim()).filter(Boolean).map(parseSkillLine);
  return { skills, racialModifiers };
}
function extractGear(body: string) {
  const combatMatch = body.match(/Combat Gear\s*([\s\S]*?)(?=\n?Other Gear\b|$)/i);
  const otherMatch = body.match(/Other Gear\s*([\s\S]*)$/i);
  const blocks = [];
  if (combatMatch) {
    const text = normalizeGearBlob(combatMatch[1]);
    if (text) blocks.push({ name: "Combat Gear", text });
  }
  if (otherMatch) {
    const text = normalizeGearBlob(otherMatch[1]);
    if (text) blocks.push({ name: "Other Gear", text });
  }
  return blocks.length > 0 ? blocks : undefined;
}
function normalizeGearBlob(raw: string) {
  return raw.split("\n").map((l) => l.trim()).filter(Boolean).join(", ").replace(/,\s*,/g, ",").replace(/;\s*,/g, ",").replace(/,\s*$/g, "").replace(/;\s*$/g, "").trim();
}
function parseEcologySection(body: string) {
  var _a, _b, _c, _d, _e, _f;
  if (!body.trim()) return undefined;
  const environment = (_b = (_a = body.match(/Environment\s+([^\n]+)/i)) == null ? undefined : _a[1]) == null ? undefined : _b.trim();
  const organization = (_d = (_c = body.match(/Organization\s+([^\n]+)/i)) == null ? undefined : _c[1]) == null ? undefined : _d.trim();
  const treasure = (_f = (_e = body.match(/Treasure\s+([^\n]+)/i)) == null ? undefined : _e[1]) == null ? undefined : _f.trim();
  if (!environment && !organization && !treasure) return undefined;
  return { environment, organization, treasure };
}
const STOP_WORDS = "You|This|As|Use|Add|Once|Grant|See|Reduce|Examine|Standard|Swift|Implement|When|If|While|DC|A|An|The|Half-elves|Half-orcs";
const NAME_WORD = `(?!(?:${STOP_WORDS})\\b)[A-Z][A-Za-z'-]*`;
const NAME_WITH_TAG = new RegExp(`^([A-Z][A-Za-z'-]*(?:\\s+${NAME_WORD}){0,3})((?:\\s+[+-]\\d+)?(?:\\s*\\([^)]*\\))+)`);
const NAME_BARE = new RegExp(`^([A-Z][A-Za-z'-]*(?:\\s+${NAME_WORD}){0,1})`);
function parseSpecialAbilitiesSection(body: string) {
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return undefined;
  return lines.map(parseSpecialAbilityLine);
}
function parseSpecialAbilityLine(line: string) {
  const tagged = line.match(NAME_WITH_TAG);
  if (tagged) return { name: tagged[0].trim(), text: line.slice(tagged[0].length).trim() };
  const bare = line.match(NAME_BARE);
  if (bare) return { name: bare[0].trim(), text: line.slice(bare[0].length).trim() };
  return { name: line, text: "" };
}
