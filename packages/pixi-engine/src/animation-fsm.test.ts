import { describe, expect, it } from "vitest";
import { AnimationFSM } from "./animation-fsm.js";

describe("AnimationFSM", () => {
	it("initializes with the correct state", () => {
		const fsm = new AnimationFSM({
			states: [{ name: "idle", frames: [0, 1, 2], loop: true }],
			transitions: [],
			initialState: "idle",
		});

		expect(fsm.state).toBe("idle");
		expect(fsm.frameIndex).toBe(0);
	});

	it("throws if initial state does not exist", () => {
		expect(
			() =>
				new AnimationFSM({
					states: [{ name: "idle", frames: [0] }],
					transitions: [],
					initialState: "missing",
				}),
		).toThrow('Initial state "missing" not found');
	});
});
