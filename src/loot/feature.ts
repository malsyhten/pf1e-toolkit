/**
 * feature.ts
 *
 * Loot packages: a ```loot block the GM preps in a note, posts to Discord with
 * its magic and prices hidden, and reveals item by item. A reveal edits the
 * original post and announces itself in a short new message.
 *
 * State is keyed by note path + package name (not line number), so text can be
 * added above the block without losing what has been revealed.
 */
import { MarkdownPostProcessorContext, MarkdownRenderChild, Notice, Plugin } from "obsidian";
import { keepClicksInBlock } from "../shared/blockClicks";
import { EditableMessage } from "../shared/discord";
import { LootConfig, LootItem, parseLootConfig } from "./lootConfig";
import { appraisedMessage, buildLootText, identifiedMessage } from "./lootMessage";
import { LootItemState, LootState, emptyLootState, setRevealed } from "./lootState";
import { renderLoot } from "./lootView";

export interface LootFeatureDeps {
	packages: () => Record<string, LootState>;
	persist(): Promise<void>;
	/** Sends or edits the package's post; see `upsertDiscordMessage`. */
	upsert(message: EditableMessage, messageId: string | null): Promise<string | null>;
	announce(message: string): Promise<void>;
}

/** Discord's limit for the text of an embed. */
const EMBED_LIMIT = 4096;
const TITLE_LIMIT = 256;

/** How many ```loot blocks in the note carry this name — two would fight over one Discord post. */
export function countPackagesNamed(noteText: string, name: string): number {
	const fences = noteText.matchAll(/^(`{3,}|~{3,})loot[^\S\n]*\n([\s\S]*?)^\1/gm);
	return [...fences].filter((m) => parseLootConfig(m[2]).name.toLowerCase() === name.toLowerCase()).length;
}

export class LootFeature {
	/** Blocks on screen. `path` follows renames, so an already-open block keeps its state. */
	private blocks = new Set<{ path: string; render: () => void }>();
	/** Packages with a Discord request in flight: their buttons are disabled, so a double click can't post twice. */
	private busy = new Set<string>();

	constructor(private plugin: Plugin, private deps: LootFeatureDeps) {}

	register(): void {
		this.plugin.registerMarkdownCodeBlockProcessor("loot", (source, el, ctx) => this.renderBlock(source, el, ctx));
		this.plugin.registerEvent(
			this.plugin.app.vault.on("rename", (file, oldPath) => {
				for (const block of this.blocks) if (block.path === oldPath) block.path = file.path;
				const packages = this.deps.packages();
				const moved = Object.keys(packages).filter((key) => key.startsWith(`${oldPath}::`));
				for (const key of moved) {
					packages[`${file.path}::${key.slice(oldPath.length + 2)}`] = packages[key];
					delete packages[key];
				}
				if (moved.length > 0) void this.deps.persist();
			})
		);
	}

	private notify(): void {
		for (const block of [...this.blocks]) block.render();
	}

	private async run(key: string, work: () => Promise<void>): Promise<void> {
		if (this.busy.has(key)) return;
		this.busy.add(key);
		this.notify();
		try {
			await work();
		} finally {
			this.busy.delete(key);
			this.notify();
		}
	}

	/** Throws when Discord couldn't be updated; `postedText` is then left alone, so the view offers "Update post". */
	private async sync(config: LootConfig, state: LootState): Promise<void> {
		const text = buildLootText(config, state);
		if (text.length > EMBED_LIMIT) {
			new Notice("This loot package is too long for one Discord post. Split it into two blocks.");
			return;
		}
		const title = `💰 ${config.name}`.slice(0, TITLE_LIMIT);
		const id = await this.deps.upsert({ title, text }, state.messageId);
		if (id === null) {
			// Deleted in Discord: go back to "Not posted" so the button makes a fresh one.
			state.messageId = null;
			state.postedText = null;
		} else {
			state.messageId = id;
			state.postedText = text;
		}
		await this.deps.persist();
	}

	private async trySync(config: LootConfig, state: LootState): Promise<void> {
		try {
			await this.sync(config, state);
		} catch (e) {
			new Notice(`Couldn't update the loot post in Discord: ${e instanceof Error ? e.message : String(e)}`);
		}
	}

	private renderBlock(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
		keepClicksInBlock(el);
		const config = parseLootConfig(source);
		const info = ctx.getSectionInfo(el);
		if (info && config.errors.length === 0 && countPackagesNamed(info.text, config.name) > 1) {
			config.errors.push("Another loot block in this note has the same name. Give each one its own name.");
		}
		const block = { path: ctx.sourcePath, render: () => {} };
		const key = () => `${block.path}::${config.name.toLowerCase()}`;
		const stateFor = (): LootState => (this.deps.packages()[key()] ??= emptyLootState());

		const reveal = (itemId: string, change: Partial<LootItemState>, announce?: (s: LootState, i: LootItem) => string) =>
			void this.run(key(), async () => {
				const item = config.items.find((i) => i.id === itemId);
				if (!item) return;
				const state = stateFor();
				setRevealed(state, item, change);
				await this.deps.persist();
				// Before the package is posted there is nothing to edit and nothing to spoil in the channel.
				if (state.messageId === null) return;
				await this.trySync(config, state);
				if (announce) await this.deps.announce(announce(state, item));
			});

		block.render = () =>
			renderLoot(el, config, this.deps.packages()[key()] ?? emptyLootState(), {
				busy: this.busy.has(key()),
				post: () => void this.run(key(), () => this.trySync(config, stateFor())),
				identify: (id) => reveal(id, { identified: true }, (_s, item) => identifiedMessage(item)),
				appraise: (id) => reveal(id, { appraised: true }, appraisedMessage),
				hide: (id) => reveal(id, { identified: false, appraised: false }),
			});

		block.render();
		this.blocks.add(block);
		const child = new MarkdownRenderChild(el);
		child.register(() => this.blocks.delete(block));
		ctx.addChild(child);
	}
}

export function registerLootFeature(plugin: Plugin, deps: LootFeatureDeps): LootFeature {
	const feature = new LootFeature(plugin, deps);
	feature.register();
	return feature;
}
