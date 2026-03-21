import { describe, expect, it } from "vitest";
import { MYSTERY_ROOM_HP_MULTIPLIER, Tier } from "../shared/index.js";
import { generateRunMap } from "./run-map.js";

describe("generateRunMap", () => {
	it("generates a 7-node branching map", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes).toHaveLength(7);
	});

	it("has 4 fights, 2 mysteries, 1 boss", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes.filter((n) => n.type === "fight")).toHaveLength(4);
		expect(map.nodes.filter((n) => n.type === "mystery")).toHaveLength(2);
		expect(map.nodes.filter((n) => n.type === "boss")).toHaveLength(1);
	});

	it("has correct branching structure", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes[0].nextNodes).toEqual([1, 2]);
		expect(map.nodes[1].nextNodes).toEqual([3]);
		expect(map.nodes[2].nextNodes).toEqual([3]);
		expect(map.nodes[3].nextNodes).toEqual([4, 5]);
		expect(map.nodes[4].nextNodes).toEqual([6]);
		expect(map.nodes[5].nextNodes).toEqual([6]);
		expect(map.nodes[6].nextNodes).toEqual([]);
	});

	it("is deterministic (same seed = same map)", () => {
		const map1 = generateRunMap("det-seed", Tier.ADDITION_BASIC);
		const map2 = generateRunMap("det-seed", Tier.ADDITION_BASIC);
		for (let i = 0; i < map1.nodes.length; i++) {
			expect(map1.nodes[i].type).toBe(map2.nodes[i].type);
			expect(map1.nodes[i].enemyHp).toBe(map2.nodes[i].enemyHp);
		}
	});

	it("different seeds produce different maps", () => {
		const map1 = generateRunMap("seed-a", Tier.ADDITION_BASIC);
		const map2 = generateRunMap("seed-b", Tier.ADDITION_BASIC);
		const hp1 = map1.nodes.map((n) => n.enemyHp);
		const hp2 = map2.nodes.map((n) => n.enemyHp);
		expect(hp1.every((hp, i) => hp === hp2[i])).toBe(false);
	});

	it("mystery rooms have ~1.4x HP", () => {
		const map = generateRunMap("seed-hp", Tier.ADDITION_BASIC);
		const mysteries = map.nodes.filter((n) => n.type === "mystery");
		const minExpected = Math.round(9 * MYSTERY_ROOM_HP_MULTIPLIER);
		const maxExpected = Math.round(15 * MYSTERY_ROOM_HP_MULTIPLIER);
		for (const m of mysteries) {
			expect(m.enemyHp).toBeGreaterThanOrEqual(minExpected);
			expect(m.enemyHp).toBeLessThanOrEqual(maxExpected);
		}
	});

	it("boss HP is higher than fights", () => {
		const map = generateRunMap("seed-boss", Tier.ADDITION_BASIC);
		const boss = map.nodes.find((n) => n.type === "boss");
		const maxFight = Math.max(...map.nodes.filter((n) => n.type === "fight").map((n) => n.enemyHp));
		expect(boss!.enemyHp).toBeGreaterThan(maxFight);
	});

	it("hpScale multiplies all enemy HP", () => {
		const base = generateRunMap("seed-scale", Tier.ADDITION_BASIC, 1);
		const scaled = generateRunMap("seed-scale", Tier.ADDITION_BASIC, 1.5);
		for (let i = 0; i < base.nodes.length; i++) {
			expect(scaled.nodes[i].enemyHp).toBeGreaterThan(base.nodes[i].enemyHp);
		}
	});

	it("starts at node 0", () => {
		expect(generateRunMap("s", Tier.ADDITION_BASIC).currentNodeId).toBe(0);
	});

	it("all nodes start not completed", () => {
		for (const n of generateRunMap("s", Tier.ADDITION_BASIC).nodes) {
			expect(n.completed).toBe(false);
		}
	});
});
