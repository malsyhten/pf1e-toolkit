/**
 * heroLab.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-party-hud plugin (phase 2 of the
 * merge), unchanged apart from import paths.
 *
 * It lives in shared/ because three plugins parsed Hero Lab exports before the
 * merge: this one for PCs, pf1e-statblock for a ```herolab fence, and
 * pf1e-encounter's own lightweight port. This is the PC-side parser; the
 * stat-block side is src/statblock/parse/herolab-txt.ts.
 */
/**
 * heroLabParser.ts
 *
 * Parses Hero Lab .txt exports (Pathfinder 1e "statblock" format) into
 * structured CharacterStats objects.
 *
 * Verified against two real exports with different Hero Lab output settings:
 *  - "compact" mode: one line per field, no blank-line padding
 *  - "spaced" mode: blank lines between every field, some fields wrapped
 *    across multiple lines (e.g. Melee attacks, save bonus notes)
 *  - files may contain more than one creature block (a PC followed by an
 *    animal companion / familiar), separated by a lone divider line that
 *    is NOT part of a Section-heading triple.
 *
 * Strategy:
 *  1. Strip BOM + the Hero Lab/Paizo trademark footer.
 *  2. Split the file into per-creature blocks. A "----" divider line is
 *     part of a section header (Defense/Offense/Statistics/Special
 *     Abilities) if a heading immediately precedes or follows it;
 *     otherwise it's a boundary between creatures.
 *  3. Within a block, keep the header lines (name / race-class-level /
 *     alignment / Init line) un-merged, since they don't start with a
 *     recognizable field label.
 *  4. In the body, merge any line that doesn't start with a known field
 *     label onto the previous field -- this transparently handles both
 *     compact and spaced/wrapped export styles with one code path.
 */

export interface CharacterStats {
	name: string;
	descriptor: string | null; // race/class/level + alignment/size/type, joined
	initiative: string | null;
	perception: string | null;
	ac: number | null;
	touch: number | null;
	flatFooted: number | null;
	acRaw: string | null;
	hpMax: number | null;
	hpCurrent: number | null; // falls back to hpMax if HeroLab didn't record damage
	hpRaw: string | null;
	fort: string | null;
	ref: string | null;
	will: string | null;
	savesRaw: string | null;
	speed: string | null;
	melee: string | null;
	ranged: string | null;
	abilities: { str: number; dex: number; con: number; int: number; wis: number; cha: number } | null;
	baseAtk: string | null;
	cmb: string | null;
	cmd: string | null;
	feats: string | null;
	traits: string | null;
	skillsRaw: string | null;
	languages: string | null;
	specialQualities: string | null;
	/**
	 * Everything else, grouped by the section it appeared in (Defense/Offense/
	 * Statistics/Special Abilities) -- Special Attacks, spells, gear, defensive
	 * abilities, implement schools, etc. Not broken into individual fields yet;
	 * a full-sheet view renders these as supplementary text per section.
	 */
	extras: Record<string, string[]>;
	/** Companions / familiars found in the same file, attached to the preceding PC block. */
	companions: CharacterStats[];
	/** Source filename, so the HUD can show where a stale/missing parse came from. */
	sourceFile: string;
}

const SECTION_HEADINGS = new Set(["Defense", "Offense", "Statistics", "Special Abilities"]);
const DIVIDER_RE = /^-{5,}$/;

// Longest-first so "MAX HP" is matched before "hp", "Special Attacks" before nothing, etc.
const FIELD_LABELS = [
	"MAX HP", "AC", "hp", "Sanity", "Fort", "Init", "Speed", "Melee", "Ranged",
	"Space", "Reach", "Special Attacks", "Str", "Base Atk", "Feats", "Traits",
	"Skills", "Languages", "SQ", "Special", "Combat Gear", "Other Gear",
	"Implement Schools", "Resonant", "Focus",
].sort((a, b) => b.length - a.length);
const FIELD_START_RE = new RegExp("^(" + FIELD_LABELS.map(escapeRegExp).join("|") + ")\\b");

function escapeRegExp(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripFooter(text: string): string {
	return text.split("Hero Lab and the Hero Lab logo")[0];
}

/** Split a whole file into raw per-creature block strings. */
function splitBlocks(text: string): string[] {
	text = text.replace(/^\uFEFF/, "");
	text = stripFooter(text);
	const lines = text.split("\n");
	const blocks: string[] = [];
	let current: string[] = [];

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (DIVIDER_RE.test(line.trim())) {
			let j = i + 1;
			while (j < lines.length && lines[j].trim() === "") j++;
			const next = j < lines.length ? lines[j].trim() : "";
			const prev = current.length ? current[current.length - 1].trim() : "";
			if (SECTION_HEADINGS.has(next) || SECTION_HEADINGS.has(prev)) {
				// Divider that opens or closes a section heading -- stays in this block.
				current.push(line);
				continue;
			}
			// Otherwise this divider is a boundary before the next creature.
			if (current.some((l) => l.trim() !== "")) blocks.push(current.join("\n"));
			current = [];
			continue;
		}
		current.push(line);
	}
	if (current.some((l) => l.trim() !== "")) blocks.push(current.join("\n"));
	return blocks.filter((b) => b.trim() !== "");
}

/**
 * Collapse blank lines and merge any line that isn't a divider, a section
 * heading, or the start of a known field onto the previous line. This is
 * what makes both compact and "spaced/wrapped" Hero Lab exports parse the
 * same way.
 */
function normalizeBody(bodyText: string): string[] {
	const rawLines = bodyText.split("\n").map((l) => l.trimEnd());
	const merged: string[] = [];
	for (const raw of rawLines) {
		const s = raw.trim();
		if (s === "") continue;
		if (DIVIDER_RE.test(s) || SECTION_HEADINGS.has(s)) {
			merged.push(s);
			continue;
		}
		const prev = merged.length ? merged[merged.length - 1] : "";
		const prevIsBoundary = merged.length === 0 || DIVIDER_RE.test(prev) || SECTION_HEADINGS.has(prev);
		if (FIELD_START_RE.test(s) || prevIsBoundary) {
			merged.push(s);
		} else {
			merged[merged.length - 1] = prev + " " + s;
		}
	}
	return merged;
}

function fieldLabelOf(line: string): string | null {
	const m = FIELD_START_RE.exec(line);
	return m ? m[1] : null;
}

function parseCreatureBlock(block: string, sourceFile: string): CharacterStats {
	const rawLines = block.split("\n").map((l) => l.trim()).filter((l) => l !== "");

	// --- header: name / class-race-level / alignment-size-type / Init line ---
	const headerRaw: string[] = [];
	let hi = 0;
	while (hi < rawLines.length && !DIVIDER_RE.test(rawLines[hi])) {
		headerRaw.push(rawLines[hi]);
		hi++;
	}
	const name = headerRaw[0] ?? "Unknown";
	const initIdx = headerRaw.findIndex((h) => h.startsWith("Init"));
	const initSenses = initIdx >= 0 ? headerRaw[initIdx] : null;
	const descriptorLines = headerRaw.slice(1, initIdx >= 0 ? initIdx : undefined);
	const descriptor = descriptorLines.length ? descriptorLines.join(" | ") : null;
	const percMatch = initSenses ? /Perception\s*([+-]?\d+)/.exec(initSenses) : null;

	// --- body: everything from the first divider onward, continuation-merged ---
	let dividerPos = -1;
	const originalLines = block.split("\n");
	for (let i = 0; i < originalLines.length; i++) {
		if (DIVIDER_RE.test(originalLines[i].trim())) {
			dividerPos = i;
			break;
		}
	}
	const bodyText = dividerPos >= 0 ? originalLines.slice(dividerPos).join("\n") : block;
	const lines = normalizeBody(bodyText);

	const stats: CharacterStats = {
		name,
		descriptor,
		initiative: initSenses ? (initSenses.match(/Init\s*([+-]?\d+)/)?.[1] ?? null) : null,
		perception: percMatch ? percMatch[1] : null,
		ac: null,
		touch: null,
		flatFooted: null,
		acRaw: null,
		hpMax: null,
		hpCurrent: null,
		hpRaw: null,
		fort: null,
		ref: null,
		will: null,
		savesRaw: null,
		speed: null,
		melee: null,
		ranged: null,
		abilities: null,
		baseAtk: null,
		cmb: null,
		cmd: null,
		feats: null,
		traits: null,
		skillsRaw: null,
		languages: null,
		specialQualities: null,
		extras: {},
		companions: [],
		sourceFile,
	};

	let currentSection = "Header";
	for (const line of lines) {
		if (DIVIDER_RE.test(line)) continue;
		if (SECTION_HEADINGS.has(line)) {
			currentSection = line;
			continue;
		}
		const label = fieldLabelOf(line);
		let handled = true;

		if (label === "AC") {
			stats.acRaw = line;
			const nums = line.split("(")[0].match(/\d+/g);
			if (nums && nums.length >= 3) {
				stats.ac = parseInt(nums[0], 10);
				stats.touch = parseInt(nums[1], 10);
				stats.flatFooted = parseInt(nums[2], 10);
			}
		} else if (label === "hp" || label === "MAX HP") {
			stats.hpRaw = line;
			const max = line.match(/\d+/);
			if (max) stats.hpMax = parseInt(max[0], 10);
			const current = line.match(/currently (\d+)/);
			stats.hpCurrent = current ? parseInt(current[1], 10) : stats.hpMax;
		} else if (label === "Fort") {
			stats.savesRaw = line;
			const m = /Fort\s*([+-]?\d+),\s*Ref\s*([+-]?\d+),\s*Will\s*([+-]?\d+)/.exec(line);
			if (m) {
				stats.fort = m[1];
				stats.ref = m[2];
				stats.will = m[3];
			}
		} else if (label === "Speed") {
			stats.speed = line;
		} else if (label === "Melee") {
			stats.melee = line;
		} else if (label === "Ranged") {
			stats.ranged = line;
		} else if (label === "Str") {
			const m = /Str\s*(\d+),\s*Dex\s*(\d+),\s*Con\s*(\d+),\s*Int\s*(\d+),\s*Wis\s*(\d+),\s*Cha\s*(\d+)/.exec(line);
			if (m) {
				stats.abilities = {
					str: parseInt(m[1], 10), dex: parseInt(m[2], 10), con: parseInt(m[3], 10),
					int: parseInt(m[4], 10), wis: parseInt(m[5], 10), cha: parseInt(m[6], 10),
				};
			}
		} else if (label === "Base Atk") {
			const m = /Base Atk\s*([+-]?\d+);\s*CMB\s*([+-]?\d+);\s*CMD\s*(\d+)/.exec(line);
			if (m) {
				stats.baseAtk = m[1];
				stats.cmb = m[2];
				stats.cmd = m[3];
			} else {
				handled = false;
			}
		} else if (label === "Feats") {
			stats.feats = line;
		} else if (label === "Traits") {
			stats.traits = line;
		} else if (label === "Skills") {
			stats.skillsRaw = line;
		} else if (label === "Languages") {
			stats.languages = line;
		} else if (label === "SQ" || label === "Special") {
			stats.specialQualities = line;
		} else {
			handled = false;
		}

		// Anything not broken into a dedicated field above (Special Attacks + spells,
		// Defensive Abilities, Sanity, Combat/Other Gear, Implement Schools, the full
		// Special Abilities text, etc.) is kept as supplementary text per section, for
		// the full-sheet view.
		if (!handled) {
			if (!stats.extras[currentSection]) stats.extras[currentSection] = [];
			stats.extras[currentSection].push(line);
		}
	}

	return stats;
}

/**
 * Parse a full Hero Lab .txt export (which may contain a PC plus one or
 * more companions/familiars) into a list of top-level CharacterStats, each
 * with any trailing companion blocks attached to it.
 *
 * Heuristic for "is this a companion, not a new PC": its descriptor/header
 * contains "CR" immediately after the name (Hero Lab's format for NPCs/
 * animal companions/familiars), rather than a "<levels> <class> <level>" PC line.
 */
export function parseHeroLabFile(text: string, sourceFile: string): CharacterStats[] {
	const blocks = splitBlocks(text).map((b) => parseCreatureBlock(b, sourceFile));
	const results: CharacterStats[] = [];
	for (const creature of blocks) {
		const isCompanion = /\bCR\b/.test(creature.name) || (creature.descriptor?.startsWith("CR") ?? false)
			|| /\sCR\s/.test(creature.name);
		if (isCompanion && results.length > 0) {
			results[results.length - 1].companions.push(creature);
		} else {
			results.push(creature);
		}
	}
	return results;
}
