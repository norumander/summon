/**
 * Run Map Generation
 *
 * Generates a 6-node linear map from tier config and a seeded RNG.
 * Structure: 4 standard fights, 2 mystery rooms, 1 boss.
 * 2 branch points that reconverge before the boss.
 * Left branch = fight, right branch = mystery room.
 *
 * The map is deterministic: same seed + tier → same map.
 */

import {
	MYSTERY_ROOM_HP_MULTIPLIER,
	type MapNode,
	type RunMap,
	TIER_CONFIGS,
	type Tier,
} from "../shared/index.js";

/**
 * Simple seeded PRNG (mulberry32).
 * Deterministic: same seed always produces the same sequence.
 */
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

/** Get a random integer in [min, max] using the seeded RNG. */
function seededRandInt(rng: () => number, min: number, max: number): number {
	return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Generate a run map from a seed and tier.
 *
 * Map structure (linear with 2 branch points):
 *   Node 0: fight
 *   Node 1: fight (left branch 1) | Node 2: mystery (right branch 1)
 *   Node 3: fight (reconverge)
 *   Node 4: fight (left branch 2) | Node 5: mystery (right branch 2)
 *   Node 6: boss
 */
export function generateRunMap(seed: string, tier: Tier): RunMap {
	const rng = createSeededRNG(seed);
	const config = TIER_CONFIGS[tier];
	const [standardMinHp, standardMaxHp] = config.standardEnemyHp;
	const [bossMinHp, bossMaxHp] = config.bossEnemyHp;

	const nodes: MapNode[] = [];

	// Node 0: opening fight
	const fight0Hp = seededRandInt(rng, standardMinHp, standardMaxHp);
	nodes.push({
		id: 0,
		type: "fight",
		enemyHp: fight0Hp,
		shapePattern: null,
		nextNodes: [1, 2],
		completed: false,
	});

	// Branch 1: fight (left) and mystery (right)
	const fight1Hp = seededRandInt(rng, standardMinHp, standardMaxHp);
	nodes.push({
		id: 1,
		type: "fight",
		enemyHp: fight1Hp,
		shapePattern: null,
		nextNodes: [3],
		completed: false,
	});

	const mystery1BaseHp = seededRandInt(rng, standardMinHp, standardMaxHp);
	const mystery1Hp = Math.round(mystery1BaseHp * MYSTERY_ROOM_HP_MULTIPLIER);
	nodes.push({
		id: 2,
		type: "mystery",
		enemyHp: mystery1Hp,
		shapePattern: null,
		nextNodes: [3],
		completed: false,
	});

	// Node 3: reconverge fight
	const fight3Hp = seededRandInt(rng, standardMinHp, standardMaxHp);
	nodes.push({
		id: 3,
		type: "fight",
		enemyHp: fight3Hp,
		shapePattern: null,
		nextNodes: [4, 5],
		completed: false,
	});

	// Branch 2: fight (left) and mystery (right)
	const fight4Hp = seededRandInt(rng, standardMinHp, standardMaxHp);
	nodes.push({
		id: 4,
		type: "fight",
		enemyHp: fight4Hp,
		shapePattern: null,
		nextNodes: [6],
		completed: false,
	});

	const mystery2BaseHp = seededRandInt(rng, standardMinHp, standardMaxHp);
	const mystery2Hp = Math.round(mystery2BaseHp * MYSTERY_ROOM_HP_MULTIPLIER);
	nodes.push({
		id: 5,
		type: "mystery",
		enemyHp: mystery2Hp,
		shapePattern: null,
		nextNodes: [6],
		completed: false,
	});

	// Node 6: boss
	const bossHp = seededRandInt(rng, bossMinHp, bossMaxHp);
	nodes.push({
		id: 6,
		type: "boss",
		enemyHp: bossHp,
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
