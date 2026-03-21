/**
 * Ascension System
 *
 * An ascension is a set of 3 maps played in sequence.
 * Each ascension level determines:
 * - Which tiers/operations appear in each map
 * - HP scaling
 * - A name and description for the selector
 *
 * Ascensions unlock sequentially — clearing the current one unlocks the next.
 */

import { Tier } from "../shared/index.js";

export interface AscensionMap {
	/** Display name for this map within the ascension */
	name: string;
	/** The tier used for problem generation */
	tier: Tier;
	/** HP multiplier */
	hpScale: number;
}

export interface AscensionLevel {
	/** Unique ID */
	id: number;
	/** Display name */
	name: string;
	/** Short description */
	description: string;
	/** Color accent for the selector */
	color: string;
	/** The 3 maps in this ascension */
	maps: [AscensionMap, AscensionMap, AscensionMap];
}

/**
 * All ascension levels.
 * Each contains 3 maps with increasing difficulty within the ascension.
 */
export const ASCENSION_LEVELS: AscensionLevel[] = [
	{
		id: 1,
		name: "Addition Basics",
		description: "Sums up to 10",
		color: "#4080e0",
		maps: [
			{ name: "Forest Path", tier: Tier.ADDITION_BASIC, hpScale: 1.0 },
			{ name: "Mountain Trail", tier: Tier.ADDITION_BASIC, hpScale: 1.2 },
			{ name: "Summit", tier: Tier.ADDITION_BASIC, hpScale: 1.4 },
		],
	},
	{
		id: 2,
		name: "Addition Advanced",
		description: "Sums up to 18",
		color: "#6060d0",
		maps: [
			{ name: "Dark Woods", tier: Tier.ADDITION_ADVANCED, hpScale: 1.0 },
			{ name: "Cavern Depths", tier: Tier.ADDITION_ADVANCED, hpScale: 1.2 },
			{ name: "Dragon's Lair", tier: Tier.ADDITION_ADVANCED, hpScale: 1.5 },
		],
	},
	{
		id: 3,
		name: "Missing Numbers",
		description: "Find the missing addend",
		color: "#a050c0",
		maps: [
			{ name: "Enchanted Garden", tier: Tier.MISSING_ADDEND, hpScale: 1.0 },
			{ name: "Crystal Cave", tier: Tier.MISSING_ADDEND, hpScale: 1.3 },
			{ name: "Wizard's Tower", tier: Tier.MISSING_ADDEND, hpScale: 1.6 },
		],
	},
	{
		id: 4,
		name: "Subtraction Basics",
		description: "Differences up to 10",
		color: "#e06040",
		maps: [
			{ name: "Lava Fields", tier: Tier.SUBTRACTION_BASIC, hpScale: 1.0 },
			{ name: "Ash Wastes", tier: Tier.SUBTRACTION_BASIC, hpScale: 1.3 },
			{ name: "Volcano Core", tier: Tier.SUBTRACTION_BASIC, hpScale: 1.6 },
		],
	},
	{
		id: 5,
		name: "Subtraction Advanced",
		description: "Larger differences",
		color: "#c04040",
		maps: [
			{ name: "Frozen Tundra", tier: Tier.SUBTRACTION_ADVANCED, hpScale: 1.0 },
			{ name: "Ice Caves", tier: Tier.SUBTRACTION_ADVANCED, hpScale: 1.3 },
			{ name: "Frost Giant", tier: Tier.SUBTRACTION_ADVANCED, hpScale: 1.7 },
		],
	},
	{
		id: 6,
		name: "Mixed Operations",
		description: "Addition and subtraction combined",
		color: "#e0a020",
		maps: [
			{ name: "Shadow Realm", tier: Tier.MIXED, hpScale: 1.0 },
			{ name: "Void Rift", tier: Tier.MIXED, hpScale: 1.4 },
			{ name: "Final Boss", tier: Tier.MIXED, hpScale: 1.8 },
		],
	},
];

/** Get an ascension level by ID. */
export function getAscension(id: number): AscensionLevel | undefined {
	return ASCENSION_LEVELS.find((a) => a.id === id);
}

/** Get the highest unlocked ascension (based on cleared ascensions). */
export function getUnlockedAscensions(clearedAscensionIds: number[]): AscensionLevel[] {
	// Always unlock ascension 1. Each cleared ascension unlocks the next.
	const maxCleared = clearedAscensionIds.length > 0 ? Math.max(...clearedAscensionIds) : 0;
	const maxUnlocked = maxCleared + 1;
	return ASCENSION_LEVELS.filter((a) => a.id <= maxUnlocked);
}
