import { describe, expect, it } from "vitest";
import { Tier } from "../shared/index.js";
import { generateRunMap } from "./run-map.js";

describe("generateRunMap", () => {
	it("generates a 3-node map (2 fights + 1 boss)", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes).toHaveLength(3);
	});

	it("has exactly 2 fight nodes and 1 boss node", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		const fights = map.nodes.filter((n) => n.type === "fight");
		const bosses = map.nodes.filter((n) => n.type === "boss");
		expect(fights).toHaveLength(2);
		expect(bosses).toHaveLength(1);
	});

	it("nodes are linear: 0→1→2", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes[0].nextNodes).toEqual([1]);
		expect(map.nodes[1].nextNodes).toEqual([2]);
		expect(map.nodes[2].nextNodes).toEqual([]);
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
		const hp1 = map1.nodes.map((n) => n.enemyHp);
		const hp2 = map2.nodes.map((n) => n.enemyHp);
		const allSame = hp1.every((hp, i) => hp === hp2[i]);
		expect(allSame).toBe(false);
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

	it("ascension scales enemy HP", () => {
		const base = generateRunMap("seed-asc", Tier.ADDITION_BASIC, 0);
		const asc2 = generateRunMap("seed-asc", Tier.ADDITION_BASIC, 2);

		// Ascension 2: HP * 1.4
		for (let i = 0; i < base.nodes.length; i++) {
			expect(asc2.nodes[i].enemyHp).toBeGreaterThan(base.nodes[i].enemyHp);
		}
	});
});
