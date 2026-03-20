import { describe, expect, it } from "vitest";
import { MYSTERY_ROOM_HP_MULTIPLIER, Tier } from "../shared/index.js";
import { generateRunMap } from "./run-map.js";

describe("generateRunMap", () => {
	it("generates a map with the correct number of nodes", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		// 4 fights + 2 mystery + 1 boss = 7 nodes, but branch points share nodes
		// Structure: start → branch1 (fight OR mystery) → reconverge → branch2 (fight OR mystery) → reconverge → boss
		// Total unique nodes should reflect the linear map with branch structure
		expect(map.nodes.length).toBeGreaterThanOrEqual(6);
	});

	it("has exactly 1 boss node", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		const bossNodes = map.nodes.filter((n) => n.type === "boss");
		expect(bossNodes).toHaveLength(1);
	});

	it("has fight and mystery nodes", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		const fights = map.nodes.filter((n) => n.type === "fight");
		const mysteries = map.nodes.filter((n) => n.type === "mystery");

		expect(fights.length).toBeGreaterThanOrEqual(2);
		expect(mysteries.length).toBeGreaterThanOrEqual(1);
	});

	it("produces the same map for the same seed (deterministic)", () => {
		const map1 = generateRunMap("deterministic-seed", Tier.ADDITION_BASIC);
		const map2 = generateRunMap("deterministic-seed", Tier.ADDITION_BASIC);

		expect(map1.nodes.length).toBe(map2.nodes.length);
		for (let i = 0; i < map1.nodes.length; i++) {
			expect(map1.nodes[i].type).toBe(map2.nodes[i].type);
			expect(map1.nodes[i].enemyHp).toBe(map2.nodes[i].enemyHp);
		}
	});

	it("produces different maps for different seeds", () => {
		const map1 = generateRunMap("seed-a", Tier.ADDITION_BASIC);
		const map2 = generateRunMap("seed-b", Tier.ADDITION_BASIC);

		// Maps may coincidentally match, but HP values should differ for most seeds
		const hp1 = map1.nodes.map((n) => n.enemyHp);
		const hp2 = map2.nodes.map((n) => n.enemyHp);
		const allSame = hp1.every((hp, i) => hp === hp2[i]);
		// Probabilistically, different seeds should produce different maps
		// (not guaranteed, but very likely)
		expect(allSame).toBe(false);
	});

	it("mystery rooms have HP within the 1.4x standard range", () => {
		const map = generateRunMap("seed-hp", Tier.ADDITION_BASIC);
		const mysteries = map.nodes.filter((n) => n.type === "mystery");
		// Tier 1: standard HP range [9, 15], so mystery HP = round(base * 1.4)
		// Min: round(9 * 1.4) = 13, Max: round(15 * 1.4) = 21
		const minExpected = Math.round(9 * MYSTERY_ROOM_HP_MULTIPLIER);
		const maxExpected = Math.round(15 * MYSTERY_ROOM_HP_MULTIPLIER);

		for (const mystery of mysteries) {
			expect(mystery.enemyHp).toBeGreaterThanOrEqual(minExpected);
			expect(mystery.enemyHp).toBeLessThanOrEqual(maxExpected);
		}
	});

	it("boss HP is higher than standard fights", () => {
		const map = generateRunMap("seed-boss", Tier.ADDITION_BASIC);
		const boss = map.nodes.find((n) => n.type === "boss");
		const fights = map.nodes.filter((n) => n.type === "fight");

		expect(boss).toBeDefined();
		if (boss && fights.length > 0) {
			const maxFightHp = Math.max(...fights.map((n) => n.enemyHp));
			expect(boss.enemyHp).toBeGreaterThan(maxFightHp);
		}
	});

	it("starts at node 0", () => {
		const map = generateRunMap("seed-start", Tier.ADDITION_BASIC);
		expect(map.currentNodeId).toBe(0);
	});

	it("stores the seed", () => {
		const map = generateRunMap("my-seed", Tier.ADDITION_BASIC);
		expect(map.seed).toBe("my-seed");
	});

	it("all nodes start as not completed", () => {
		const map = generateRunMap("seed-complete", Tier.ADDITION_BASIC);
		for (const node of map.nodes) {
			expect(node.completed).toBe(false);
		}
	});

	it("boss node has no next nodes", () => {
		const map = generateRunMap("seed-end", Tier.ADDITION_BASIC);
		const boss = map.nodes.find((n) => n.type === "boss");
		expect(boss).toBeDefined();
		expect(boss?.nextNodes).toEqual([]);
	});
});
