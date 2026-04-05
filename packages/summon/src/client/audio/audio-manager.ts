/**
 * AudioManager — singleton that owns the AudioContext for the entire app.
 *
 * Lazy-loads audio clips on demand, caches as AudioBuffer objects.
 * play() returns a Promise that resolves when the clip finishes — this
 * drives synchronized counting animations.
 *
 * stop() cancels the current clip AND any pending sequence clips.
 * The interrupted Promise rejects with AbortError.
 */

import { showToast } from "../components/Toast.js";

const MUTE_KEY = "summon_audio_muted";

/** Tracks which clip paths have already been warned about (avoid toast spam). */
const warnedPaths = new Set<string>();

export class AudioManager {
	private _ctx: AudioContext | null;
	private cache = new Map<string, AudioBuffer>();
	private currentSource: AudioBufferSourceNode | null = null;
	private abortController: AbortController | null = null;
	private _muted: boolean;
	private _volume = 1;

	constructor(ctx?: AudioContext) {
		this._ctx = ctx ?? null;
		try {
			this._muted = localStorage.getItem(MUTE_KEY) === "true";
		} catch {
			this._muted = false; // localStorage blocked in sandboxed iframes
		}
	}

	/** Lazy AudioContext — created on first use (requires user interaction). */
	getContext(): AudioContext {
		if (!this._ctx) this._ctx = new AudioContext();
		return this._ctx;
	}

	get muted(): boolean {
		return this._muted;
	}
	set muted(value: boolean) {
		this._muted = value;
		try {
			localStorage.setItem(MUTE_KEY, String(value));
		} catch {
			// localStorage blocked in sandboxed iframes — mute state is in-memory only
		}
	}

	get volume(): number {
		return this._volume;
	}
	set volume(value: number) {
		this._volume = Math.max(0, Math.min(1, value));
	}

	async load(clipPath: string): Promise<AudioBuffer> {
		const cached = this.cache.get(clipPath);
		if (cached) return cached;

		const response = await fetch(clipPath);
		if (!response.ok) throw new Error(`Failed to load audio: ${clipPath}`);
		const arrayBuffer = await response.arrayBuffer();
		const audioBuffer = await this.getContext().decodeAudioData(arrayBuffer);
		this.cache.set(clipPath, audioBuffer);
		return audioBuffer;
	}

	async play(clipPath: string): Promise<void> {
		if (this._muted) return;

		// Auto-stop any current playback — prevents all overlapping
		this.stop();

		const ctx = this.getContext();
		if (ctx.state === "suspended") {
			await ctx.resume();
		}

		let buffer: AudioBuffer;
		try {
			buffer = await this.load(clipPath);
		} catch {
			if (!warnedPaths.has(clipPath)) {
				warnedPaths.add(clipPath);
				showToast(`Audio clip not found: ${clipPath}`, "warning");
			}
			return;
		}

		return new Promise<void>((resolve, reject) => {
			const ac = new AbortController();
			this.abortController = ac;

			const source = ctx.createBufferSource();
			source.buffer = buffer;

			const gain = ctx.createGain();
			gain.gain.value = this._volume;
			source.connect(gain);
			gain.connect(ctx.destination);

			this.currentSource = source;

			const cleanup = () => {
				source.removeEventListener("ended", onEnded);
				ac.signal.removeEventListener("abort", onAbort);
				this.currentSource = null;
				this.abortController = null;
			};

			const onEnded = () => {
				cleanup();
				resolve();
			};
			const onAbort = () => {
				try {
					source.stop();
				} catch {
					/* already stopped */
				}
				cleanup();
				reject(new DOMException("Playback aborted", "AbortError"));
			};

			source.addEventListener("ended", onEnded);
			ac.signal.addEventListener("abort", onAbort);
			source.start();
		});
	}

	async playSequence(clipPaths: string[]): Promise<void> {
		for (const path of clipPaths) {
			await this.play(path);
		}
	}

	stop(): void {
		this.abortController?.abort();
	}

	async preload(clipPaths: string[]): Promise<void> {
		await Promise.all(clipPaths.map((p) => this.load(p).catch(() => {})));
	}
}

// Lazy singleton — created on first access
let instance: AudioManager | null = null;

export function getAudioManager(): AudioManager {
	if (!instance) {
		instance = new AudioManager();
	}
	return instance;
}

/** For testing: replace the singleton. */
export function setAudioManager(mgr: AudioManager): void {
	instance = mgr;
}
