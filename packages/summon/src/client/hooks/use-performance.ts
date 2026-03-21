/**
 * Performance Monitoring (TASK-034)
 *
 * Tracks key performance metrics:
 * - TTI (Time to Interactive) — target < 3s (PF-1)
 * - Answer response time — target < 100ms (PF-2)
 * - Bundle size verified at build time
 */

import { useEffect, useRef } from "react";

/**
 * Track answer submission response time.
 * Returns a start/stop pair for measuring the gap between
 * answer submission and visual feedback.
 */
export function useAnswerResponseTime() {
	const startTimeRef = useRef<number>(0);

	const startTiming = () => {
		startTimeRef.current = performance.now();
	};

	const stopTiming = (): number => {
		const elapsed = performance.now() - startTimeRef.current;
		if (elapsed > 100) {
			console.warn(`PF-2 violation: Answer response took ${elapsed.toFixed(0)}ms (target: <100ms)`);
		}
		return elapsed;
	};

	return { startTiming, stopTiming };
}

/**
 * Log TTI on initial page load.
 * Uses the Performance API to measure time to first meaningful paint.
 */
export function useLogTTI() {
	useEffect(() => {
		if (typeof window === "undefined" || !window.performance) return;

		// Wait for load event, then measure
		const measureTTI = () => {
			const entries = performance.getEntriesByType("navigation");
			if (entries.length > 0) {
				const nav = entries[0] as PerformanceNavigationTiming;
				const tti = nav.domInteractive - nav.startTime;
				if (tti > 3000) {
					console.warn(`PF-1 warning: TTI is ${tti.toFixed(0)}ms (target: <3000ms)`);
				}
			}
		};

		if (document.readyState === "complete") {
			measureTTI();
		} else {
			window.addEventListener("load", measureTTI, { once: true });
		}
	}, []);
}
