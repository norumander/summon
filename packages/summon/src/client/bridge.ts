/**
 * ChatBridge postMessage Bridge Client
 *
 * Minimal implementation of the ChatBridge postMessage protocol for Summon.
 * Handles: READY signaling, tool invocation dispatch, token updates, state sync.
 *
 * Message format: { type: string, id: string (UUID), payload: T, timestamp: number }
 */

import { useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BridgeMessage<T = unknown> {
	type: string;
	id: string;
	payload: T;
	timestamp: number;
}

interface ToolInvocationPayload {
	tool: string;
	parameters: Record<string, unknown>;
	toolCallId: string;
}

interface AckPayload {
	originalMessageId: string;
	status: "received" | "processing" | "completed" | "error";
	result?: unknown;
}

interface TokenUpdatePayload {
	token: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createMessage<T>(type: string, payload: T): BridgeMessage<T> {
	return {
		type,
		id: crypto.randomUUID(),
		payload,
		timestamp: Date.now(),
	};
}

function sendToParent<T>(type: string, payload: T): void {
	window.parent.postMessage(createMessage(type, payload), "*");
}

// ---------------------------------------------------------------------------
// Public API — message senders
// ---------------------------------------------------------------------------

/** Detect if we're running inside an iframe (e.g. ChatBridge sandboxed embed). */
export function isEmbedded(): boolean {
	try {
		return window.self !== window.top;
	} catch {
		return true; // Cross-origin restriction means we're in an iframe
	}
}

/** Signal to the parent that the iframe is loaded and ready for tool calls. */
export function sendReady(): void {
	sendToParent("READY", {});
}

/** Push state snapshot to the parent for context. */
export function sendStateUpdate(state: Record<string, unknown>): void {
	sendToParent("STATE_UPDATE", state);
}

/** Signal tool/app completion to the parent. */
export function sendCompletion(
	summary: string,
	data?: Record<string, unknown>,
): void {
	sendToParent("COMPLETION", { summary, data });
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export type ToolHandlers = Record<
	string,
	(params: Record<string, unknown>) => Promise<unknown>
>;

/**
 * React hook that listens for TOOL_INVOCATION messages from the parent,
 * dispatches to the matching handler, and sends ACK messages back.
 *
 * Flow:
 *   1. Parent sends TOOL_INVOCATION
 *   2. We ACK "received"
 *   3. Run handler
 *   4. ACK "completed" with result (or "error" on failure)
 */
export function useBridgeToolHandler(handlers: ToolHandlers): void {
	const handlersRef = useRef(handlers);
	handlersRef.current = handlers;

	useEffect(() => {
		const onMessage = async (event: MessageEvent) => {
			// Validate: only accept messages from the parent window
			if (event.source !== window.parent) return;

			const msg = event.data as BridgeMessage<ToolInvocationPayload>;
			if (!msg?.type || !msg?.id || msg.type !== "TOOL_INVOCATION") return;

			const { tool, parameters } = msg.payload;

			// ACK received
			sendToParent("ACK", {
				originalMessageId: msg.id,
				status: "received",
			} satisfies AckPayload);

			const handler = handlersRef.current[tool];
			if (!handler) {
				sendToParent("ACK", {
					originalMessageId: msg.id,
					status: "error",
					result: { message: `Unknown tool: ${tool}` },
				} satisfies AckPayload);
				return;
			}

			try {
				const result = await handler(parameters);
				sendToParent("ACK", {
					originalMessageId: msg.id,
					status: "completed",
					result,
				} satisfies AckPayload);
			} catch (err) {
				sendToParent("ACK", {
					originalMessageId: msg.id,
					status: "error",
					result: {
						message:
							err instanceof Error ? err.message : String(err),
					},
				} satisfies AckPayload);
			}
		};

		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);
}

// Module-scope token store — sessionStorage/localStorage are blocked in
// sandboxed iframes without allow-same-origin, so we use plain memory.
let _bridgeToken: string | null = null;

/**
 * React hook that listens for TOKEN_UPDATE messages from the parent.
 * Returns the current bridge token (or null if not yet received).
 * Stores in module-scope variable for non-React code access via getBridgeToken().
 */
export function useBridgeToken(): string | null {
	const [token, setToken] = useState<string | null>(null);

	useEffect(() => {
		const onMessage = (event: MessageEvent) => {
			if (event.source !== window.parent) return;

			const msg = event.data as BridgeMessage<TokenUpdatePayload>;
			if (msg?.type !== "TOKEN_UPDATE") return;

			const payload = msg.payload;
			if (payload?.token) {
				_bridgeToken = payload.token;
				setToken(payload.token);
			}
		};

		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	return token;
}

// ---------------------------------------------------------------------------
// Bridge token accessor for non-React code (fetch wrappers, sync manager)
// ---------------------------------------------------------------------------

/** Returns the current bridge token from in-memory store, or null. */
export function getBridgeToken(): string | null {
	return _bridgeToken;
}
