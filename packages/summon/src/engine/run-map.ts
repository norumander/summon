/**
 * Run Map Generation
 *
 * Each map is a 7-node structure with branches:
 *   Node 0: fight
 *   Node 1: fight (left branch) | Node 2: mystery (right branch)
 *   Node 3: fight (reconverge)
 *   Node 4: fight (left branch) | Node 5: mystery (right branch)
 *   Node 6: boss
 *
 * An ascension consists of 3 maps played in sequence.
 * The ascension level determines tier/operations per map.
 *
 * Deterministic: same seed + tier → same map.
 */

import {
	MYSTERY_ROOM_HP_MULTIPLIER,
	type MapNode,
	type RunMap,
	TIER_CONFIGS,
	type Tier,
} from "../shared/index.js";

function createSeededRNG(seed: string): () => number {
	let h = 0;
	for (let i = 0; i < seed.length; i++) {
		h = Math.imul(31, h) + seed.charCodeAt(i);
	}

	return () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), h | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function seededRandInt(rng: () => number, min: number, max: number): number {
	return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Generate a single 7-node branching map.
 *
 * @param seed - Deterministic seed
 * @param tier - Tier for HP calibration
 * @param hpScale - Multiplier for enemy HP (ascension scaling)
 */
export function generateRunMap(seed: string, tier: Tier, hpScale = 1): RunMap {
	const rng = createSeededRNG(seed);
	const config = TIER_CONFIGS[tier];
	const [standardMinHp, standardMaxHp] = config.standardEnemyHp;
	const [bossMinHp, bossMaxHp] = config.bossEnemyHp;

	const scale = (hp: number) => Math.round(hp * hpScale);

	const nodes: MapNode[] = [];

	// Node 0: tutorial (auto-launches, shown on map after completion)
	nodes.push({
		id: 0,
		type: "tutorial",
		enemyHp: 0, // Tutorial manages its own HP
		shapePattern: null,
		nextNodes: [1],
		completed: false,
	});

	// Node 1: opening fight
	nodes.push({
		id: 1,
		type: "fight",
		enemyHp: scale(seededRandInt(rng, standardMinHp, standardMaxHp)),
		shapePattern: null,
		nextNodes: [2, 3],
		completed: false,
	});

	// Branch 1: fight (left) and mystery (right)
	nodes.push({
		id: 2,
		type: "fight",
		enemyHp: scale(seededRandInt(rng, standardMinHp, standardMaxHp)),
		shapePattern: null,
		nextNodes: [4],
		completed: false,
	});

	const mystery1BaseHp = seededRandInt(rng, standardMinHp, standardMaxHp);
	nodes.push({
		id: 3,
		type: "mystery",
		enemyHp: scale(Math.round(mystery1BaseHp * MYSTERY_ROOM_HP_MULTIPLIER)),
		shapePattern: null,
		nextNodes: [4],
		completed: false,
	});

	// Node 4: reconverge fight
	nodes.push({
		id: 4,
		type: "fight",
		enemyHp: scale(seededRandInt(rng, standardMinHp, standardMaxHp)),
		shapePattern: null,
		nextNodes: [5, 6],
		completed: false,
	});

	// Branch 2: fight (left) and mystery (right)
	nodes.push({
		id: 5,
		type: "fight",
		enemyHp: scale(seededRandInt(rng, standardMinHp, standardMaxHp)),
		shapePattern: null,
		nextNodes: [7],
		completed: false,
	});

	const mystery2BaseHp = seededRandInt(rng, standardMinHp, standardMaxHp);
	nodes.push({
		id: 6,
		type: "mystery",
		enemyHp: scale(Math.round(mystery2BaseHp * MYSTERY_ROOM_HP_MULTIPLIER)),
		shapePattern: null,
		nextNodes: [7],
		completed: false,
	});

	// Node 7: boss
	nodes.push({
		id: 7,
		type: "boss",
		enemyHp: scale(seededRandInt(rng, bossMinHp, bossMaxHp)),
		shapePattern: null,
		nextNodes: [],
		completed: false,
	});

	return {
		nodes,
		currentNodeId: 0,
		seed,
	};
}
