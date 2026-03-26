/**
 * useNarration — React hook for voice narration playback.
 *
 * Wraps AudioManager with React lifecycle:
 * - Auto-stops on unmount
 * - Shared global mute with useSound
 * - Swallows AbortError from stop() interruptions
 * - Returns stable object reference (safe for useEffect deps)
 */

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { getAudioManager } from "../audio/audio-manager.js";

// External store for muted state — triggers re-renders across all consumers
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
}
function getMuted() {
	return getAudioManager().muted;
}

export function useNarration() {
	const mounted = useRef(true);

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			getAudioManager().stop();
		};
	}, []);

	const muted = useSyncExternalStore(subscribe, getMuted);

	const play = useCallback(async (clipPath: string) => {
		if (!mounted.current) return;
		try {
			await getAudioManager().play(clipPath);
		} catch (e) {
			if (e instanceof DOMException && e.name === "AbortError") return;
			throw e;
		}
	}, []);

	const playSequence = useCallback(async (clipPaths: string[]) => {
		if (!mounted.current) return;
		try {
			await getAudioManager().playSequence(clipPaths);
		} catch (e) {
			if (e instanceof DOMException && e.name === "AbortError") return;
			throw e;
		}
	}, []);

	const stop = useCallback(() => getAudioManager().stop(), []);

	const preload = useCallback(async (clipPaths: string[]) => {
		await getAudioManager().preload(clipPaths);
	}, []);

	const toggleMute = useCallback(() => {
		const mgr = getAudioManager();
		mgr.muted = !mgr.muted;
		for (const cb of listeners) cb();
	}, []);

	return useMemo(
		() => ({ play, playSequence, stop, preload, muted, toggleMute }),
		[play, playSequence, stop, preload, muted, toggleMute],
	);
}
