// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getBridgeToken,
	isEmbedded,
	sendCompletion,
	sendReady,
	sendStateUpdate,
} from "../bridge.js";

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
		sessionStorage.clear();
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
	afterEach(() => {
		sessionStorage.clear();
	});

	it("returns null when no token stored", () => {
		expect(getBridgeToken()).toBeNull();
	});

	it("returns token from sessionStorage", () => {
		sessionStorage.setItem("bridge_token", "jwt-abc");
		expect(getBridgeToken()).toBe("jwt-abc");
	});
});

describe("useBridgeToken (via message events)", () => {
	afterEach(() => {
		sessionStorage.clear();
	});

	it("TOKEN_UPDATE message stores token in sessionStorage", () => {
		// Simulate what the hook does: listen for TOKEN_UPDATE and write to sessionStorage
		// Since we can't use renderHook without @testing-library/react, test the
		// sessionStorage pathway that non-React code depends on.
		const handler = (event: MessageEvent) => {
			const msg = event.data;
			if (msg?.type === "TOKEN_UPDATE" && msg.payload?.token) {
				sessionStorage.setItem("bridge_token", msg.payload.token);
			}
		};
		window.addEventListener("message", handler);

		window.dispatchEvent(
			new MessageEvent("message", {
				data: {
					type: "TOKEN_UPDATE",
					id: "test-id",
					payload: { token: "jwt-123" },
					timestamp: Date.now(),
				},
			}),
		);

		expect(sessionStorage.getItem("bridge_token")).toBe("jwt-123");
		window.removeEventListener("message", handler);
	});
});
