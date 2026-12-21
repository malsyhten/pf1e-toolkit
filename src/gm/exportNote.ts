/**
 * exportNote.ts
 *
 * Moved 2026-09-11 from the standalone pf1e-gm-screen plugin (phase 4 of the
 * merge), unchanged apart from import paths.
 */
/**
 * exportNote.ts
 *
 * Turns a rolled GeneratedNpc into a plain markdown note (simple frontmatter
 * + body sections) so a throwaway roll can become a persistent, hand-editable
 * NPC note. Deliberately minimal — this is a starting point for the GM to
 * flesh out, not a generated stat block (that's pf1e-statblock's job).
 *
 * The Secret goes last-but-one under its own heading, marked GM-only: it's
 * the one part of the sketch a GM reading the note aloud should skip.
 *
 * The "Suggested stat blocks" section is the closest this gets to numbers: a
 * few links to stat blocks that already exist in the vault (see
 * `statblockSuggest.ts`), left as suggestions for the GM to accept or ignore.
 */
import { App, Notice, TFile, normalizePath } from "obsidian";
import { GeneratedNpc, personalityComposite, appearanceComposite, roleComposite, secretComposite } from "./npcGenerator";
import { Suggestion } from "./statblockSuggest";

/** `[[path/to/note|Display Name]]`, with the `.md` Obsidian doesn't want in a wikilink stripped. */
function wikilink(path: string, display: string): string {
	return `[[${path.replace(/\.md$/, "")}|${display}]]`;
}

function suggestionLines(suggestions: Suggestion[]): string[] {
	if (suggestions.length === 0) return [];
	return [
		"## Suggested stat blocks",
		"",
		"Closest matches already in this vault — a starting point to copy or ignore, not this NPC's stats:",
		"",
		...suggestions.map((s) => `- ${wikilink(s.entry.path, s.entry.name)} — ${s.why}`),
		"",
	];
}

function noteBody(npc: GeneratedNpc, suggestions: Suggestion[]): string {
	return [
		"---",
		`name: ${npc.fullName}`,
		`gender: ${npc.gender}`,
		`role: ${npc.role.id}`,
		`standing: ${npc.standing.id}`,
		`flavor: ${npc.flavor.id}`,
		"tags: [npc, generated]",
		"---",
		"",
		`# ${npc.fullName}`,
		"",
		"## Role",
		"",
		roleComposite(npc),
		"",
		"## Appearance",
		"",
		appearanceComposite(npc),
		"",
		"## Personality",
		"",
		personalityComposite(npc),
		"",
		"## Quote",
		"",
		`> ${npc.quote.text.replace(/^"|"$/g, "")}`,
		"",
		"## Secret",
		"",
		"*GM only.* " + secretComposite(npc),
		"",
		...suggestionLines(suggestions),
	].join("\n");
}

/** Vault-relative-safe filename: strip characters Obsidian/most filesystems reject. */
function safeFileName(name: string): string {
	return name.replace(/[\\/:*?"<>|]/g, "").trim();
}

/**
 * Creates the note in `folder` (created if it doesn't exist), disambiguating
 * with a numeric suffix if a note with that name already exists — never
 * silently overwrites an existing NPC note.
 */
export async function exportNpcToNote(
	app: App,
	npc: GeneratedNpc,
	folder: string,
	suggestions: Suggestion[] = []
): Promise<TFile> {
	const folderPath = normalizePath(folder.trim() || "NPC");
	const existingFolder = app.vault.getAbstractFileByPath(folderPath);
	if (!existingFolder) {
		await app.vault.createFolder(folderPath);
	}

	const baseName = safeFileName(npc.fullName) || "Unnamed NPC";
	let candidate = `${folderPath}/${baseName}.md`;
	let n = 1;
	while (app.vault.getAbstractFileByPath(normalizePath(candidate))) {
		n += 1;
		candidate = `${folderPath}/${baseName} ${n}.md`;
	}
	const path = normalizePath(candidate);

	const file = await app.vault.create(path, noteBody(npc, suggestions));
	new Notice(`Saved NPC note: ${path}`);
	return file;
}
