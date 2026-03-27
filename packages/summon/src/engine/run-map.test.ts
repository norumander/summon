import { describe, expect, it } from "vitest";
import { MYSTERY_ROOM_HP_MULTIPLIER, Tier } from "../shared/index.js";
import { generateRunMap } from "./run-map.js";

describe("generateRunMap", () => {
	it("generates an 8-node branching map (tutorial + 7 combat)", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes).toHaveLength(8);
	});

	it("has 1 tutorial, 4 fights, 2 mysteries, 1 boss", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
		expect(map.nodes.filter((n) => n.type === "tutorial")).toHaveLength(1);
		expect(map.nodes.filter((n) => n.type === "fight")).toHaveLength(4);
		expect(map.nodes.filter((n) => n.type === "mystery")).toHaveLength(2);
		expect(map.nodes.filter((n) => n.type === "boss")).toHaveLength(1);
	});

	it("has correct branching structure", () => {
		const map = generateRunMap("seed-1", Tier.ADDITION_BASIC);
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
		// Compare fight nodes only (tutorial has 0 HP, boss might match)
		const fights1 = map1.nodes.filter((n) => n.type === "fight").map((n) => n.enemyHp);
		const fights2 = map2.nodes.filter((n) => n.type === "fight").map((n) => n.enemyHp);
		expect(fights1.every((hp, i) => hp === fights2[i])).toBe(false);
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

	it("hpScale multiplies all combat node HP", () => {
		const base = generateRunMap("seed-scale", Tier.ADDITION_BASIC, 1);
		const scaled = generateRunMap("seed-scale", Tier.ADDITION_BASIC, 1.5);
		// Compare only combat nodes (skip tutorial which has 0 HP)
		const combatBase = base.nodes.filter((n) => n.type !== "tutorial");
		const combatScaled = scaled.nodes.filter((n) => n.type !== "tutorial");
		for (let i = 0; i < combatBase.length; i++) {
			expect(combatScaled[i].enemyHp).toBeGreaterThan(combatBase[i].enemyHp);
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

	it("tutorial node has 0 HP", () => {
		const map = generateRunMap("s", Tier.ADDITION_BASIC);
		const tutorial = map.nodes.find((n) => n.type === "tutorial");
		expect(tutorial).toBeDefined();
		expect(tutorial!.enemyHp).toBe(0);
	});
});
