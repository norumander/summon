/**
 * Run Map Generation
 *
 * Generates a 3-node linear map: 2 standard fights + 1 boss.
 * Shorter runs (3 levels per run) with ascension levels for complexity.
 * Deterministic: same seed + tier → same map.
 */

import { type MapNode, type RunMap, TIER_CONFIGS, type Tier } from "../shared/index.js";

/**
 * Simple seeded PRNG (mulberry32).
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

function seededRandInt(rng: () => number, min: number, max: number): number {
	return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Generate a 3-node run map: Fight → Fight → Boss
 *
 * Ascension level scales enemy HP:
 *   Ascension 0: base HP
 *   Ascension 1+: HP * (1 + ascension * 0.2)
 */
export function generateRunMap(seed: string, tier: Tier, ascension = 0): RunMap {
	const rng = createSeededRNG(seed);
	const config = TIER_CONFIGS[tier];
	const [standardMinHp, standardMaxHp] = config.standardEnemyHp;
	const [bossMinHp, bossMaxHp] = config.bossEnemyHp;

	const hpScale = 1 + ascension * 0.2;
	const scaleHp = (hp: number) => Math.round(hp * hpScale);

	const nodes: MapNode[] = [];

	// Node 0: Fight 1
	nodes.push({
		id: 0,
		type: "fight",
		enemyHp: scaleHp(seededRandInt(rng, standardMinHp, standardMaxHp)),
		shapePattern: null,
		nextNodes: [1],
		completed: false,
	});

	// Node 1: Fight 2
	nodes.push({
		id: 1,
		type: "fight",
		enemyHp: scaleHp(seededRandInt(rng, standardMinHp, standardMaxHp)),
		shapePattern: null,
		nextNodes: [2],
		completed: false,
	});

	// Node 2: Boss
	nodes.push({
		id: 2,
		type: "boss",
		enemyHp: scaleHp(seededRandInt(rng, bossMinHp, bossMaxHp)),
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
