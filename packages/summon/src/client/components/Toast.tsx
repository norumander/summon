/**
 * Toast — minimal notification system for surfacing non-blocking messages.
 *
 * Usage:
 *   import { showToast } from "./Toast.js";
 *   showToast("Audio clip not found: /audio/counting/one.mp3", "warning");
 *
 * Renders a fixed-position toast in the bottom-center of the screen.
 * Auto-dismisses after 5 seconds. Multiple toasts stack.
 */

import { useEffect, useState, useSyncExternalStore } from "react";

interface ToastMessage {
	id: number;
	text: string;
	type: "info" | "warning" | "error";
}

let nextId = 0;
let toasts: ToastMessage[] = [];
const listeners = new Set<() => void>();

function notify() {
	for (const cb of listeners) cb();
}

export function showToast(text: string, type: "info" | "warning" | "error" = "info") {
	// Deduplicate: don't show the same message if it's already visible
	if (toasts.some((t) => t.text === text)) return;

	const id = nextId++;
	toasts = [...toasts, { id, text, type }];
	notify();

	setTimeout(() => {
		toasts = toasts.filter((t) => t.id !== id);
		notify();
	}, 5000);
}

function subscribe(cb: () => void) {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
}
function getSnapshot() {
	return toasts;
}

const COLORS: Record<string, string> = {
	info: "var(--color-accent, #4a9eff)",
	warning: "#f5a623",
	error: "var(--color-incorrect, #e74c3c)",
};

export function ToastContainer() {
	const current = useSyncExternalStore(subscribe, getSnapshot);

	if (current.length === 0) return null;

	return (
		<div
			style={{
				position: "fixed",
				bottom: 24,
				left: "50%",
				transform: "translateX(-50%)",
				zIndex: 9999,
				display: "flex",
				flexDirection: "column",
				gap: 8,
				pointerEvents: "none",
			}}
		>
			{current.map((toast) => (
				<div
					key={toast.id}
					style={{
						background: "rgba(0, 0, 0, 0.9)",
						color: "#fff",
						padding: "10px 20px",
						borderRadius: "var(--radius-md, 8px)",
						fontSize: "0.875rem",
						maxWidth: 400,
						borderLeft: `4px solid ${COLORS[toast.type]}`,
						pointerEvents: "auto",
					}}
				>
					{toast.text}
				</div>
			))}
		</div>
	);
}
