/**
 * main.ts
 *
 * PF1e Toolkit entry point — one plugin for what used to be four
 * (pf1e-statblock, pf1e-party-hud, pf1e-encounter, pf1e-gm-screen).
 *
 * Stat blocks, the party HUD, the encounter tracker, loot and the GM screen,
 * all registered here. The one-time import of the four old plugins' settings
 * was removed on 2026-12-20, after it had run, for the public release.
 */
import { Plugin } from "obsidian";
import { registerStatblockFeature } from "./statblock/feature";
import { PartyFeature, registerPartyFeature } from "./party/feature";
import { registerEncounterFeature } from "./encounter/feature";
import { emitOverlayEvent } from "./shared/overlay";
import { registerGmFeature } from "./gm/feature";
import { registerLootFeature } from "./loot/feature";
import { postToDiscord, upsertDiscordMessage } from "./shared/discord";
import { DEFAULT_SETTINGS, ToolkitSettings, ToolkitSettingTab, lootDiscordSettings, withDefaults } from "./settings";

export default class Pf1eToolkitPlugin extends Plugin {
	settings: ToolkitSettings = DEFAULT_SETTINGS;
	/** Set in onload; the settings tab and (from phase 3) the encounter feature read PCs through it. */
	party?: PartyFeature;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new ToolkitSettingTab(this.app, this));

		registerStatblockFeature(this, {
			postSaveRoll: (message) => void postToDiscord(this.settings.discord, message, "save roll"),
			postAttackRoll: (message) => void postToDiscord(this.settings.discord, message, "attack roll"),
			emitOverlay: (event) => emitOverlayEvent(this.settings.overlay, event),
		});

		const party = registerPartyFeature(this, {
			getWatchFolder: () => this.settings.party.watchFolder,
			getHpOverride: (name) => {
				const key = name.trim().toLowerCase();
				return key in this.settings.party.hpOverrides ? this.settings.party.hpOverrides[key] : null;
			},
			setHpOverride: (name, value) => {
				this.settings.party.hpOverrides[name.trim().toLowerCase()] = value;
				void this.saveSettings();
			},
		});
		this.party = party;

		const encounter = registerEncounterFeature(this, {
			party,
			getThresholds: () => this.settings.encounter.thresholds,
			getEncounterState: (key) => this.settings.encounter.encounters[key],
			setEncounterState: (key, state) => {
				this.settings.encounter.encounters[key] = state;
			},
			persist: () => void this.saveSettings(),
			postToDiscord: (message, what) => void postToDiscord(this.settings.discord, message, what),
			emitOverlay: (event) => emitOverlayEvent(this.settings.overlay, event),
		});

		registerLootFeature(this, {
			packages: () => this.settings.loot.packages,
			persist: () => this.saveSettings(),
			upsert: (message, messageId) => upsertDiscordMessage(lootDiscordSettings(this.settings), message, messageId),
			announce: (message) => postToDiscord(lootDiscordSettings(this.settings), message, "loot reveal"),
		});

		registerGmFeature(this, {
			// One index for the whole toolkit: the encounter feature owns it, the NPC generator reads it.
			statblocks: encounter.statblocks,
			getNpcFolder: () => this.settings.gm.npcFolder,
			suggestionsEnabled: () => this.settings.gm.suggestStatblocks,
			getDiceHistory: () => this.settings.gm.diceHistory,
			setDiceHistory: (history) => {
				this.settings.gm.diceHistory = history;
				void this.saveSettings();
			},
			getDiceHistoryLimit: () => this.settings.gm.diceHistoryLimit,
		});
	}

	async loadSettings(): Promise<void> {
		this.settings = withDefaults(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
