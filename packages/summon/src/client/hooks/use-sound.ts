/**
 * Sound Effects Manager (TASK-033)
 *
 * All 7 sound effects: card play whoosh, correct chime, wrong "bonk",
 * shape match click, enemy defeat poof, tier unlock fanfare, boss entrance rumble.
 *
 * - All mutable via global toggle
 * - Sound is never the sole indicator of game state
 * - Audio loads lazily (not blocking TTI)
 */

import { useCallback, useState } from "react";

export type SoundEffect =
	| "card-play"
	| "correct"
	| "wrong"
	| "shape-match"
	| "enemy-defeat"
	| "tier-unlock"
	| "boss-entrance";

// Web Audio API context — created lazily on first user interaction
let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext {
	if (!audioContext) {
		audioContext = new AudioContext();
	}
	return audioContext;
}

/**
 * Generate a simple synthesized sound effect.
 * Uses Web Audio API oscillators — no external audio files needed.
 */
function playSynthSound(type: SoundEffect): void {
	const ctx = getAudioContext();
	if (ctx.state === "suspended") {
		ctx.resume();
	}

	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.connect(gain);
	gain.connect(ctx.destination);

	const now = ctx.currentTime;

	switch (type) {
		case "card-play": // Short whoosh
			osc.type = "sine";
			osc.frequency.setValueAtTime(200, now);
			osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
			gain.gain.setValueAtTime(0.15, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
			osc.start(now);
			osc.stop(now + 0.15);
			break;

		case "correct": // Ascending chime
			osc.type = "sine";
			osc.frequency.setValueAtTime(523, now); // C5
			osc.frequency.setValueAtTime(659, now + 0.1); // E5
			osc.frequency.setValueAtTime(784, now + 0.2); // G5
			gain.gain.setValueAtTime(0.2, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
			osc.start(now);
			osc.stop(now + 0.35);
			break;

		case "wrong": // Descending bonk
			osc.type = "square";
			osc.frequency.setValueAtTime(300, now);
			osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
			gain.gain.setValueAtTime(0.12, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
			osc.start(now);
			osc.stop(now + 0.25);
			break;

		case "shape-match": // Quick click
			osc.type = "sine";
			osc.frequency.setValueAtTime(800, now);
			gain.gain.setValueAtTime(0.1, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
			osc.start(now);
			osc.stop(now + 0.05);
			break;

		case "enemy-defeat": // Poof
			osc.type = "sawtooth";
			osc.frequency.setValueAtTime(400, now);
			osc.frequency.exponentialRampToValueAtTime(50, now + 0.4);
			gain.gain.setValueAtTime(0.15, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
			osc.start(now);
			osc.stop(now + 0.4);
			break;

		case "tier-unlock": // Fanfare
			osc.type = "sine";
			osc.frequency.setValueAtTime(523, now);
			osc.frequency.setValueAtTime(659, now + 0.15);
			osc.frequency.setValueAtTime(784, now + 0.3);
			osc.frequency.setValueAtTime(1047, now + 0.45);
			gain.gain.setValueAtTime(0.2, now);
			gain.gain.setValueAtTime(0.2, now + 0.45);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
			osc.start(now);
			osc.stop(now + 0.7);
			break;

		case "boss-entrance": // Low rumble
			osc.type = "sawtooth";
			osc.frequency.setValueAtTime(60, now);
			osc.frequency.setValueAtTime(80, now + 0.3);
			osc.frequency.setValueAtTime(60, now + 0.5);
			gain.gain.setValueAtTime(0.15, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
			osc.start(now);
			osc.stop(now + 0.6);
			break;
	}
}

/**
 * Sound hook — provides play function and mute toggle.
 */
export function useSound() {
	const [muted, setMuted] = useState(false);

	const play = useCallback(
		(effect: SoundEffect) => {
			if (muted) return;
			try {
				playSynthSound(effect);
			} catch {
				// Silently fail — sound is never the sole indicator
			}
		},
		[muted],
	);

	const toggleMute = useCallback(() => {
		setMuted((prev) => !prev);
	}, []);

	return { play, muted, toggleMute };
}
