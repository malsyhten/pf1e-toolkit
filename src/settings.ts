/**
 * settings.ts
 *
 * One settings document for the whole toolkit, namespaced per feature, and
 * the single settings tab that edits it.
 *
 * Phase 1 carries the stat block feature only. Phases 2–5 add `party`,
 * `encounter` and `gm` sections here, and phase 5 adds the one-time import
 * that reads the four old plugins' `data.json` files and copies their state
 * across (copies — the originals stay put so a rollback loses nothing).
 */
import { App, Plugin, PluginSettingTab, Setting } from "obsidian";
import { DiscordSettings, DEFAULT_DISCORD_SETTINGS, postToDiscord, setWebhookAvatarFromVaultFile } from "./shared/discord";
import { DEFAULT_OVERLAY_SETTINGS, OverlaySettings } from "./shared/overlay";
import { EncounterState } from "./encounter/combatState";
import { LootState } from "./loot/lootState";
import { HistoryEntry } from "./gm/diceTrayView";
import { DEFAULT_THRESHOLDS, DifficultyThresholds } from "./encounter/xpBudget";

export interface PartySettings {
	watchFolder: string;
	/** Manually-set "current HP" per character, keyed by lowercased name. HeroLab exports rarely track
	 * live damage, so this is the source of truth once a GM edits it in a HUD, sheet or encounter. */
	hpOverrides: Record<string, number>;
}

export const DEFAULT_PARTY_SETTINGS: PartySettings = {
	watchFolder: "HeroLab",
	hpOverrides: {},
};

export interface EncounterSettings {
	thresholds: DifficultyThresholds;
	/** Persisted combat state per encounter block, keyed by `${sourcePath}::${lineStart}`. */
	encounters: Record<string, EncounterState>;
}

export const DEFAULT_ENCOUNTER_SETTINGS: EncounterSettings = {
	thresholds: DEFAULT_THRESHOLDS,
	encounters: {},
};

export interface GmSettings {
	/** Vault-relative folder "Export to note" saves generated NPCs into. */
	npcFolder: string;
	/** Off hides the suggestion section on the NPC card entirely. */
	suggestStatblocks: boolean;
	/** Dice tray history, newest first — persisted so the tray survives a reload mid-session. */
	diceHistory: HistoryEntry[];
	diceHistoryLimit: number;
}

export const DEFAULT_GM_SETTINGS: GmSettings = {
	npcFolder: "NPC",
	suggestStatblocks: true,
	diceHistory: [],
	diceHistoryLimit: 30,
};

export interface LootSettings {
	/** Where loot posts and reveals go. Blank means the main webhook, alongside the rolls. */
	webhookUrl: string;
	/** What has been revealed per loot block, keyed by `${sourcePath}::${package name}`. */
	packages: Record<string, LootState>;
}

export interface ToolkitMeta {
	/** ISO timestamp of the one-time legacy import, or null if it hasn't run. */
	legacyImportedAt: string | null;
	/** Which old plugins' data.json files it found. */
	legacyImportedFrom: string[];
}

export interface ToolkitSettings {
	meta: ToolkitMeta;
	discord: DiscordSettings;
	overlay: OverlaySettings;
	party: PartySettings;
	encounter: EncounterSettings;
	loot: LootSettings;
	gm: GmSettings;
}

export const DEFAULT_SETTINGS: ToolkitSettings = {
	meta: { legacyImportedAt: null, legacyImportedFrom: [] },
	discord: { ...DEFAULT_DISCORD_SETTINGS },
	overlay: { ...DEFAULT_OVERLAY_SETTINGS },
	party: { ...DEFAULT_PARTY_SETTINGS, hpOverrides: {} },
	encounter: { ...DEFAULT_ENCOUNTER_SETTINGS, encounters: {} },
	loot: { webhookUrl: "", packages: {} },
	gm: { ...DEFAULT_GM_SETTINGS, diceHistory: [] },
};

/** Fills in anything a stored document is missing, so an older `data.json` loads without a migration. */
export function withDefaults(loaded: Partial<ToolkitSettings> | null): ToolkitSettings {
	return {
		meta: { legacyImportedAt: null, legacyImportedFrom: [], ...(loaded?.meta ?? {}) },
		discord: { ...DEFAULT_DISCORD_SETTINGS, ...(loaded?.discord ?? {}) },
		overlay: { ...DEFAULT_OVERLAY_SETTINGS, ...(loaded?.overlay ?? {}) },
		party: { ...DEFAULT_PARTY_SETTINGS, hpOverrides: {}, ...(loaded?.party ?? {}) },
		encounter: {
			...DEFAULT_ENCOUNTER_SETTINGS,
			encounters: {},
			...(loaded?.encounter ?? {}),
			thresholds: { ...DEFAULT_THRESHOLDS, ...(loaded?.encounter?.thresholds ?? {}) },
		},
		loot: { webhookUrl: "", packages: {}, ...(loaded?.loot ?? {}) },
		gm: { ...DEFAULT_GM_SETTINGS, diceHistory: [], ...(loaded?.gm ?? {}) },
	};
}

/** The Discord settings loot posts with: its own webhook if one is set, otherwise the main one. */
export function lootDiscordSettings(settings: ToolkitSettings): DiscordSettings {
	return { ...settings.discord, webhookUrl: settings.loot.webhookUrl || settings.discord.webhookUrl };
}

export interface ToolkitPluginLike extends Plugin {
	settings: ToolkitSettings;
	saveSettings(): Promise<void>;
	/** Present once the party feature is registered; the tab reads its parse errors and rescans. */
	party?: {
		store: { getErrors(): { path: string; message: string }[] };
		scanWatchedFolder(): Promise<void>;
	};
}

export class ToolkitSettingTab extends PluginSettingTab {
	private plugin: ToolkitPluginLike;

	constructor(app: App, plugin: ToolkitPluginLike) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl).setName("Party HUD").setHeading();

		new Setting(containerEl)
			.setName("HeroLab export folder")
			.setDesc(
				'Vault-relative folder to watch for HeroLab .txt exports (e.g. "HeroLab" or "Campaign/PartyA"). Sub-folders are included.'
			)
			.addText((text) =>
				text
					.setPlaceholder("HeroLab")
					.setValue(this.plugin.settings.party.watchFolder)
					.onChange(async (value) => {
						this.plugin.settings.party.watchFolder = value.trim();
						await this.plugin.saveSettings();
						await this.plugin.party?.scanWatchedFolder();
					})
			);

		const errors = this.plugin.party?.store.getErrors() ?? [];
		if (errors.length > 0) {
			const errBox = containerEl.createDiv({ cls: "pf1e-hud-settings-errors" });
			errBox.createEl("h4", { text: "Files that failed to parse" });
			for (const err of errors) {
				errBox.createEl("div", { text: `${err.path}: ${err.message}` });
			}
		}

		new Setting(containerEl).setName("Dice tray").setHeading();

		new Setting(containerEl)
			.setName("History length")
			.setDesc("How many past rolls the tray keeps. Older rolls fall off the bottom.")
			.addText((text) =>
				text
					.setPlaceholder("30")
					.setValue(String(this.plugin.settings.gm.diceHistoryLimit))
					.onChange(async (value) => {
						const n = Number.parseInt(value, 10);
						if (!Number.isFinite(n) || n < 1) return; // Mid-typing garbage just isn't saved.
						this.plugin.settings.gm.diceHistoryLimit = Math.min(n, 200);
						this.plugin.settings.gm.diceHistory = this.plugin.settings.gm.diceHistory.slice(
							0,
							this.plugin.settings.gm.diceHistoryLimit
						);
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName("NPC generator").setHeading();

		new Setting(containerEl)
			.setName("Suggest stat blocks")
			.setDesc(
				"Match each rolled NPC against the stat blocks already in this vault and show the closest few, instead of generating stats."
			)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.gm.suggestStatblocks).onChange(async (value) => {
					this.plugin.settings.gm.suggestStatblocks = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("NPC export folder")
			.setDesc('Vault-relative folder "Export to note" saves generated NPCs into (created if it doesn\'t exist).')
			.addText((text) =>
				text
					.setPlaceholder("NPC")
					.setValue(this.plugin.settings.gm.npcFolder)
					.onChange(async (value) => {
						this.plugin.settings.gm.npcFolder = value.trim() || "NPC";
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName("Encounters").setHeading();

		containerEl.createEl("p", {
			text:
				"XP-budget difficulty bands, as a multiplier of the party's own XP budget. These are a tunable approximation, not a transcription of the Core Rulebook's encounter-design table.",
			cls: "setting-item-description",
		});

		const thresholds = this.plugin.settings.encounter.thresholds;
		for (const band of ["easy", "average", "challenging"] as const) {
			new Setting(containerEl).setName(`${band[0].toUpperCase()}${band.slice(1)} up to`).addText((text) =>
				text.setValue(String(thresholds[band])).onChange(async (value) => {
					const n = Number.parseFloat(value);
					if (!Number.isFinite(n) || n <= 0) return; // Mid-typing garbage just isn't saved.
					thresholds[band] = n;
					await this.plugin.saveSettings();
				})
			);
		}

		new Setting(containerEl).setName("OBS dice overlay").setHeading();

		new Setting(containerEl)
			.setName("Post rolls to the dice overlay")
			.setDesc(
				"For streamers who run their own OBS dice overlay server, which receives rolls over HTTP. Sends crits and fumbles on attacks, and every save. Leave off unless you run one."
			)
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.overlay.enabled).onChange(async (value) => {
					this.plugin.settings.overlay.enabled = value;
					await this.plugin.saveSettings();
				})
			);

		new Setting(containerEl)
			.setName("Overlay server URL")
			.setDesc("Where the overlay server listens. Rolls are sent here as JSON.")
			.addText((text) =>
				text
					.setPlaceholder(DEFAULT_OVERLAY_SETTINGS.url)
					.setValue(this.plugin.settings.overlay.url)
					.onChange(async (value) => {
						this.plugin.settings.overlay.url = value.trim();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName("Discord").setHeading();
		containerEl.createEl("p", {
			text:
				"Saves and attacks clicked on stat blocks, encounter rolls and initiative order are posted to this webhook. Leave it blank to copy each roll to your clipboard instead. Nothing is sent anywhere until you set one.",
			cls: "setting-item-description",
		});

		new Setting(containerEl)
			.setName("Discord webhook URL")
			.setDesc("In Discord: the channel's settings → Integrations → Webhooks → New Webhook → Copy Webhook URL. Anyone with this URL can post to the channel, so keep it private.")
			.addText((text) =>
				text
					.setPlaceholder("https://discord.com/api/webhooks/...")
					.setValue(this.plugin.settings.discord.webhookUrl)
					.onChange(async (value) => {
						this.plugin.settings.discord.webhookUrl = value.trim();
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Loot webhook URL (optional)")
			.setDesc("Posts loot packages and reveals to their own channel. Leave blank to use the webhook above. Loot already posted can't move between channels; it has to be posted again.")
			.addText((text) =>
				text
					.setPlaceholder("https://discord.com/api/webhooks/...")
					.setValue(this.plugin.settings.loot.webhookUrl)
					.onChange(async (value) => {
						this.plugin.settings.loot.webhookUrl = value.trim();
						await this.plugin.saveSettings();
					})
			)
			.addButton((btn) =>
				btn.setButtonText("Send test").onClick(() =>
					void postToDiscord(lootDiscordSettings(this.plugin.settings), "💰 Loot posts will appear in this channel.", "loot test")
				)
			);

		new Setting(containerEl).setName("Display name").addText((text) =>
			text.setValue(this.plugin.settings.discord.username).onChange(async (value) => {
				this.plugin.settings.discord.username = value;
				await this.plugin.saveSettings();
			})
		);

		new Setting(containerEl)
			.setName("Avatar image (vault path)")
			.setDesc(
				'Drop an image (png/jpg/gif/webp) anywhere in your vault and point this at it — e.g. "assets/avatar.png". Click Upload to push it to the webhook; Discord has no way to accept an avatar per-message, so this sets the webhook’s own default avatar instead, once.'
			)
			.addText((text) =>
				text
					.setPlaceholder("assets/avatar.png")
					.setValue(this.plugin.settings.discord.avatarPath)
					.onChange(async (value) => {
						this.plugin.settings.discord.avatarPath = value.trim();
						await this.plugin.saveSettings();
					})
			)
			.addButton((btn) =>
				btn.setButtonText("Upload").onClick(() => void setWebhookAvatarFromVaultFile(this.app, this.plugin.settings.discord))
			);

		new Setting(containerEl)
			.setName("Send test message")
			.setDesc("Posts a sample save roll so you can check the name and avatar before running it live.")
			.addButton((btn) =>
				btn.setButtonText("Send test").onClick(() =>
					void postToDiscord(
						this.plugin.settings.discord,
						"**Manticore** — Fortitude save: `d20 (14) + 9` = **23**",
						"save roll"
					)
				)
			);
	}
}
