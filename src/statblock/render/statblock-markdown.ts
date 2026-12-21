/**
 * statblock-markdown.ts
 *
 * Renders the Offense/Statistics/Ecology body as markdown, for Obsidian's own renderer.
 *
 * De-bundled 2026-09-11 from pf1e-statblock's compiled main.js — the code is
 * that bundle's own module, with imports/exports and types restored and no
 * behavioural change.
 */

import { AbilityKey, NamedBlock, Skill, StatBlock, ValueWithNote } from "../types";
export function renderStatBlockBodyMarkdown(sb: StatBlock): string {
  const sections = [renderOffense(sb), renderStatistics(sb), renderEcology(sb), sb.description].filter(
    (s): s is string => Boolean(s && s.trim())
  );
  return sections.join("\n\n");
}
function renderOffense(sb: StatBlock): string {
  const { speed, space, reach, specialAttacks, spellLikeAbilities, knownSpells, spellsPrepared } = sb.offense;
  const lines = [
    "**Offense**",
    `Speed ${speed.raw}`,
    joinSemicolons([space ? `Space ${space} ft.` : undefined, reach ? `Reach ${reach} ft.` : undefined]),
    specialAttacks && specialAttacks.length > 0 ? `Special Attacks ${specialAttacks.join("; ")}` : undefined,
    renderNamedBlockGroup("Spell-Like Abilities", spellLikeAbilities),
    renderNamedBlockGroup("Spells Known", knownSpells),
    renderNamedBlockGroup("Spells Prepared", spellsPrepared)
  ];
  return lines.filter(Boolean).join("\n");
}
const SPELL_OPTION_LABEL = /^(?:bloodlines?|domains?|mystery|patron|spirit|school|opposition schools?|psychic discipline|implements?)$/i;
function renderNamedBlockGroup(label: string, blocks: NamedBlock[] | undefined): string | undefined {
  if (!blocks || blocks.length === 0) return undefined;
  const preamble = blocks.find((b: NamedBlock) => !b.name);
  const rest = blocks.filter((b: NamedBlock) => b.name);
  const header = preamble ? `${label} ${preamble.text}` : label;
  // A nested caster header ("Bloodline Spell-Like Abilities" + "(CL 2nd; ...)") is a sub-heading, not a level line;
  // caster-option labels ("Bloodline Psychic", "Domains Death, Evil") read as label + value, Hero Lab style, no dash.
  const body = rest.map((b: NamedBlock) => {
    if (/(?:Spell-Like Abilities|Spells Known|Spells Prepared)$/i.test(b.name)) return `${b.name} ${b.text}`;
    if (SPELL_OPTION_LABEL.test(b.name)) {
      // `domain` + "(CL 10; ...)" is the domain-powers sub-heading; `bloodline` + "Psychic" is a level-style line.
      return /^\((?:CL|caster level)\b/i.test(b.text) ? `${capitalize(b.name)} ${b.text}` : `   ${capitalize(b.name)} ${b.text}`;
    }
    return `   ${b.name}\u2014${b.text}`;
  });
  return [header, ...body].join("\n");
}
function renderStatistics(sb: StatBlock): string {
  const { abilityScores: ab, baseAtk, cmb, cmd, feats, traits, skills, languages, specialQualities, racialModifiers, gear } = sb.statistics;
  const abilityLine = (["str", "dex", "con", "int", "wis", "cha"] as AbilityKey[]).map((key) => {
    var _a;
    return `${capitalize(key)} ${(_a = ab[key]) != null ? _a : "\u2014"}`;
  }).join(", ");
  const skillsLine = joinSemicolons([
    skills.length > 0 ? `Skills ${skills.map(formatSkill).join(", ")}` : undefined,
    racialModifiers ? `Racial Modifiers ${racialModifiers}` : undefined
  ]);
  const lines = [
    "**Statistics**",
    abilityLine,
    `Base Atk ${signed(baseAtk)}; CMB ${formatValueWithNote(cmb, true)}; CMD ${formatValueWithNote(cmd, false)}`,
    feats.length > 0 ? `Feats ${feats.join(", ")}` : undefined,
    traits && traits.length > 0 ? `Traits ${traits.join(", ")}` : undefined,
    skillsLine,
    languages && languages.length > 0 ? `Languages ${languages.join(", ")}` : undefined,
    specialQualities && specialQualities.length > 0 ? `SQ ${specialQualities.join(", ")}` : undefined,
    gear && gear.length > 0 ? gear.map((g: NamedBlock) => `${g.name} ${g.text}`).join("; ") : undefined
  ];
  return lines.filter(Boolean).join("\n");
}
function formatSkill(skill: Skill): string {
  const base = `${skill.name} ${signed(skill.modifier)}`;
  return skill.note ? `${base} (${skill.note})` : base;
}
function renderEcology(sb: StatBlock): string | undefined {
  if (!sb.ecology) return undefined;
  const { environment, organization, treasure } = sb.ecology;
  const lines = [
    "**Ecology**",
    environment ? `Environment ${environment}` : undefined,
    organization ? `Organization ${organization}` : undefined,
    treasure ? `Treasure ${treasure}` : undefined
  ];
  return lines.filter(Boolean).join("\n");
}
function signed(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}
function formatValueWithNote(v: ValueWithNote, useSign: boolean): string {
  const value = useSign ? signed(v.value) : String(v.value);
  return v.note ? `${value} (${v.note})` : value;
}
function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function joinSemicolons(parts: (string | undefined)[]): string {
  return parts.filter((p): p is string => Boolean(p && p.trim())).join("; ");
}
