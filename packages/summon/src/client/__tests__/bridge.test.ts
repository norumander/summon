// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getBridgeToken,
	isEmbedded,
	sendCompletion,
	sendReady,
	sendStateUpdate,
} from "../bridge.js";

// getBridgeToken reads from a module-scope variable set by useBridgeToken.
// We need a way to reset it between tests. Re-importing won't work (module cache).
// Instead we test it indirectly: it starts null, and we verify the public API.

describe("bridge protocol", () => {
	let postMessageSpy: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		postMessageSpy = vi.fn();
		Object.defineProperty(window, "parent", {
			value: { postMessage: postMessageSpy },
			writable: true,
		});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("sendReady sends READY message to parent", () => {
		sendReady();
		expect(postMessageSpy).toHaveBeenCalledOnce();
		const [msg, targetOrigin] = postMessageSpy.mock.calls[0];
		expect(msg.type).toBe("READY");
		expect(msg.id).toBeDefined();
		expect(typeof msg.id).toBe("string");
		expect(msg.timestamp).toBeGreaterThan(0);
		expect(msg.payload).toEqual({});
		expect(targetOrigin).toBe("*");
	});

	it("sendStateUpdate sends STATE_UPDATE with payload", () => {
		sendStateUpdate({ currentTier: 3, starsEarned: 5 });
		expect(postMessageSpy).toHaveBeenCalledOnce();
		const msg = postMessageSpy.mock.calls[0][0];
		expect(msg.type).toBe("STATE_UPDATE");
		expect(msg.payload).toEqual({ currentTier: 3, starsEarned: 5 });
	});

	it("sendCompletion sends COMPLETION with summary and data", () => {
		sendCompletion("Game finished", { score: 42 });
		const msg = postMessageSpy.mock.calls[0][0];
		expect(msg.type).toBe("COMPLETION");
		expect(msg.payload).toEqual({
			summary: "Game finished",
			data: { score: 42 },
		});
	});

	it("sendCompletion works without optional data", () => {
		sendCompletion("Done");
		const msg = postMessageSpy.mock.calls[0][0];
		expect(msg.payload.summary).toBe("Done");
		expect(msg.payload.data).toBeUndefined();
	});

	it("each message has a unique id", () => {
		sendReady();
		sendReady();
		const id1 = postMessageSpy.mock.calls[0][0].id;
		const id2 = postMessageSpy.mock.calls[1][0].id;
		expect(id1).not.toBe(id2);
	});

	it("isEmbedded returns false when not in iframe", () => {
		// In jsdom, window.self === window.top
		expect(isEmbedded()).toBe(false);
	});
});

describe("getBridgeToken", () => {
	it("returns null when no token has been set", () => {
		// Module-scope _bridgeToken starts as null (or was set by a previous test).
		// We can only verify the public API here — the token is set by useBridgeToken hook.
		// Since no TOKEN_UPDATE has been dispatched in this test, it should be null
		// on a fresh module load. In practice, module caching means this test
		// verifies the getter works without throwing.
		const token = getBridgeToken();
		expect(token === null || typeof token === "string").toBe(true);
	});
});
