import { beforeEach, describe, expect, it, vi } from "vitest";
import { AudioManager } from "./audio-manager.js";

// Mock Web Audio API
function createMockAudioContext() {
	const bufferSource = {
		buffer: null as AudioBuffer | null,
		connect: vi.fn(),
		start: vi.fn(),
		stop: vi.fn(),
		addEventListener: vi.fn((event: string, cb: () => void) => {
			if (event === "ended") setTimeout(cb, 10);
		}),
		removeEventListener: vi.fn(),
	};
	return {
		state: "running" as AudioContextState,
		resume: vi.fn().mockResolvedValue(undefined),
		createBufferSource: vi.fn(() => bufferSource),
		createGain: vi.fn(() => ({
			gain: { value: 1 },
			connect: vi.fn(),
		})),
		decodeAudioData: vi.fn().mockResolvedValue({ duration: 0.5 } as AudioBuffer),
		destination: {},
		_source: bufferSource,
	};
}

describe("AudioManager", () => {
	let manager: AudioManager;
	let mockCtx: ReturnType<typeof createMockAudioContext>;

	beforeEach(() => {
		mockCtx = createMockAudioContext();
		manager = new AudioManager(mockCtx as unknown as AudioContext);
	});

	it("play resolves when clip finishes", async () => {
		global.fetch = vi.fn().mockResolvedValue({
			ok: true,
			arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
		});
		await expect(manager.play("/audio/counting/one.mp3")).resolves.toBeUndefined();
	});

	it("stop cancels current playback and rejects promise", async () => {
		global.fetch = vi.fn().mockResolvedValue({
			ok: true,
			arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
		});
		// Override ended listener to NOT auto-fire (so we can test stop)
		mockCtx._source.addEventListener = vi.fn();
		const playPromise = manager.play("/audio/counting/one.mp3");
		// Wait a tick for the play to start before stopping
		await new Promise((r) => setTimeout(r, 0));
		manager.stop();
		await expect(playPromise).rejects.toThrow("Playback aborted");
	});

	it("caches loaded buffers", async () => {
		global.fetch = vi.fn().mockResolvedValue({
			ok: true,
			arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
		});
		await manager.load("/audio/counting/one.mp3");
		await manager.load("/audio/counting/one.mp3");
		expect(global.fetch).toHaveBeenCalledTimes(1);
	});

	it("preload loads without playing", async () => {
		global.fetch = vi.fn().mockResolvedValue({
			ok: true,
			arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
		});
		await manager.preload(["/audio/counting/one.mp3", "/audio/counting/two.mp3"]);
		expect(global.fetch).toHaveBeenCalledTimes(2);
		expect(mockCtx.createBufferSource).not.toHaveBeenCalled();
	});

	it("muted state is gettable and settable", () => {
		manager.muted = true;
		expect(manager.muted).toBe(true);
		manager.muted = false;
		expect(manager.muted).toBe(false);
	});

	it("play resolves immediately when muted", async () => {
		manager.muted = true;
		await expect(manager.play("/audio/counting/one.mp3")).resolves.toBeUndefined();
		expect(mockCtx.createBufferSource).not.toHaveBeenCalled();
	});

	it("playSequence plays clips in order", async () => {
		const played: string[] = [];
		global.fetch = vi.fn().mockImplementation((url: string) => {
			played.push(url);
			return Promise.resolve({
				ok: true,
				arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
			});
		});
		await manager.playSequence(["/audio/counting/one.mp3", "/audio/counting/two.mp3"]);
		expect(played).toEqual(["/audio/counting/one.mp3", "/audio/counting/two.mp3"]);
	});
});
