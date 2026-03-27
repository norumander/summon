/**
 * Run Map Generation
 *
 * Each map is a 7-node structure with branches:
 *   Node 0: tutorial
 *   Node 1: fight (opening)
 *   Node 2: fight (left branch) | Node 3: mystery (right branch)
 *   Node 4: fight (reconverge)
 *   Node 5: fight (left branch) | Node 6: mystery (right branch)
 *   Node 7: boss
 *
 * Heart counts are fixed per enemy type (fight=3, mystery=4, boss=5).
 * No ascension scaling — difficulty comes from pedagogical content.
 * Stored as half-heart units (fight=6, mystery=8, boss=10).
 */

import { ENEMY_HEARTS, type MapNode, type RunMap, type Tier } from "../shared/index.js";

/**
 * Generate a single 7-node branching map.
 *
 * @param seed - Deterministic seed (retained for future map variation)
 * @param tier - Tier for the encounter (used by callers, not for HP)
 * @param mapIndex - 0-based index within the ascension (tutorial only on map 0)
 */
export function generateRunMap(seed: string, _tier: Tier, mapIndex = 0): RunMap {
	const fightHearts = ENEMY_HEARTS.fight * 2;
	const mysteryHearts = ENEMY_HEARTS.mystery * 2;
	const bossHearts = ENEMY_HEARTS.boss * 2;

	const includeTutorial = mapIndex === 0;

	const nodes: MapNode[] = [
		...(includeTutorial
			? [{ id: 0, type: "tutorial" as const, enemyHearts: 0, nextNodes: [1], completed: false }]
			: []),
		{ id: 1, type: "fight", enemyHearts: fightHearts, nextNodes: [2, 3], completed: false },
		{ id: 2, type: "fight", enemyHearts: fightHearts, nextNodes: [4], completed: false },
		{ id: 3, type: "mystery", enemyHearts: mysteryHearts, nextNodes: [4], completed: false },
		{ id: 4, type: "fight", enemyHearts: fightHearts, nextNodes: [5, 6], completed: false },
		{ id: 5, type: "fight", enemyHearts: fightHearts, nextNodes: [7], completed: false },
		{ id: 6, type: "mystery", enemyHearts: mysteryHearts, nextNodes: [7], completed: false },
		{ id: 7, type: "boss", enemyHearts: bossHearts, nextNodes: [], completed: false },
	];

	return { nodes, currentNodeId: includeTutorial ? 0 : 1, seed };
}
