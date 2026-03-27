import { describe, expect, it } from "vitest";
import { ENEMY_HEARTS, Tier } from "../shared/index.js";
import { generateRunMap } from "./run-map.js";

describe("generateRunMap", () => {
	describe("map 0 (first map — includes tutorial)", () => {
		it("generates an 8-node branching map (tutorial + 7 combat)", () => {
			const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 0);
			expect(map.nodes).toHaveLength(8);
		});

		it("has 1 tutorial, 4 fights, 2 mysteries, 1 boss", () => {
			const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 0);
			expect(map.nodes.filter((n) => n.type === "tutorial")).toHaveLength(1);
			expect(map.nodes.filter((n) => n.type === "fight")).toHaveLength(4);
			expect(map.nodes.filter((n) => n.type === "mystery")).toHaveLength(2);
			expect(map.nodes.filter((n) => n.type === "boss")).toHaveLength(1);
		});

		it("has correct branching structure", () => {
			const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 0);
			expect(map.nodes[0].type).toBe("tutorial");
			expect(map.nodes[0].nextNodes).toEqual([1]);
			expect(map.nodes[1].nextNodes).toEqual([2, 3]);
			expect(map.nodes[2].nextNodes).toEqual([4]);
			expect(map.nodes[3].nextNodes).toEqual([4]);
			expect(map.nodes[4].nextNodes).toEqual([5, 6]);
			expect(map.nodes[5].nextNodes).toEqual([7]);
			expect(map.nodes[6].nextNodes).toEqual([7]);
			expect(map.nodes[7].nextNodes).toEqual([]);
		});

		it("starts at node 0 (tutorial)", () => {
			expect(generateRunMap("s", Tier.ADDITION_BASIC, 0).currentNodeId).toBe(0);
		});
	});

	describe("maps 1+ (subsequent maps — no tutorial)", () => {
		it("generates a 7-node map (no tutorial)", () => {
			const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 1);
			expect(map.nodes).toHaveLength(7);
			expect(map.nodes.filter((n) => n.type === "tutorial")).toHaveLength(0);
		});

		it("has 4 fights, 2 mysteries, 1 boss", () => {
			const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 1);
			expect(map.nodes.filter((n) => n.type === "fight")).toHaveLength(4);
			expect(map.nodes.filter((n) => n.type === "mystery")).toHaveLength(2);
			expect(map.nodes.filter((n) => n.type === "boss")).toHaveLength(1);
		});

		it("starts at node 1 (first fight)", () => {
			expect(generateRunMap("s", Tier.ADDITION_BASIC, 1).currentNodeId).toBe(1);
			expect(generateRunMap("s", Tier.ADDITION_BASIC, 2).currentNodeId).toBe(1);
		});

		it("preserves branching structure without tutorial", () => {
			const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 2);
			const node1 = map.nodes.find((n) => n.id === 1)!;
			expect(node1.nextNodes).toEqual([2, 3]);
		});
	});

	it("assigns fixed heart counts by enemy type in half-heart units", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC, 0);

		// tutorial = 0 hearts = 0 half-hearts
		const tutorial = map.nodes.find((n) => n.type === "tutorial")!;
		expect(tutorial.enemyHearts).toBe(0);

		// fights = 3 hearts = 6 half-hearts
		const fights = map.nodes.filter((n) => n.type === "fight");
		for (const f of fights) {
			expect(f.enemyHearts).toBe(ENEMY_HEARTS.fight * 2);
			expect(f.enemyHearts).toBe(6);
		}

		// mysteries = 4 hearts = 8 half-hearts
		const mysteries = map.nodes.filter((n) => n.type === "mystery");
		for (const m of mysteries) {
			expect(m.enemyHearts).toBe(ENEMY_HEARTS.mystery * 2);
			expect(m.enemyHearts).toBe(8);
		}

		// boss = 5 hearts = 10 half-hearts
		const boss = map.nodes.find((n) => n.type === "boss")!;
		expect(boss.enemyHearts).toBe(ENEMY_HEARTS.boss * 2);
		expect(boss.enemyHearts).toBe(10);
	});

	it("heart counts are the same regardless of tier", () => {
		const map1 = generateRunMap("seed-1", Tier.ADDITION_BASIC, 0);
		const map2 = generateRunMap("seed-1", Tier.MIXED, 0);

		for (let i = 0; i < map1.nodes.length; i++) {
			expect(map1.nodes[i].enemyHearts).toBe(map2.nodes[i].enemyHearts);
		}
	});

	it("is deterministic (same seed = same map)", () => {
		const map1 = generateRunMap("det-seed", Tier.ADDITION_BASIC, 0);
		const map2 = generateRunMap("det-seed", Tier.ADDITION_BASIC, 0);
		for (let i = 0; i < map1.nodes.length; i++) {
			expect(map1.nodes[i].type).toBe(map2.nodes[i].type);
			expect(map1.nodes[i].enemyHearts).toBe(map2.nodes[i].enemyHearts);
		}
	});

	it("all nodes start not completed", () => {
		for (const n of generateRunMap("s", Tier.ADDITION_BASIC, 0).nodes) {
			expect(n.completed).toBe(false);
		}
		for (const n of generateRunMap("s", Tier.ADDITION_BASIC, 1).nodes) {
			expect(n.completed).toBe(false);
		}
	});
});
