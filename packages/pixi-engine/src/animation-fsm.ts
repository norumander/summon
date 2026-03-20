/**
 * AnimationFSM — A finite state machine for sprite animations.
 *
 * Wraps an animation target with named states, frame sequences,
 * transitions, automatic `complete` events, and wildcard `*` transitions.
 *
 * Generic — no game-domain language. Speaks only in states, transitions,
 * frames, and sprites.
 */

export interface AnimationState {
	/** Unique name for this state */
	name: string;
	/** Frame indices for this animation state */
	frames: number[];
	/** Playback speed (frames per second). Default: 12 */
	fps?: number;
	/** Whether the animation loops. Default: false */
	loop?: boolean;
}

export interface AnimationTransition {
	/** Source state name. Use '*' for wildcard (any state). */
	from: string;
	/** Target state name */
	to: string;
}

export interface AnimationFSMConfig {
	/** All available animation states */
	states: AnimationState[];
	/** Allowed transitions between states */
	transitions: AnimationTransition[];
	/** The initial state name */
	initialState: string;
}

export type AnimationFSMEvents = {
	/** Emitted when a non-looping animation completes all frames */
	complete: (stateName: string) => void;
	/** Emitted on every state transition */
	transition: (from: string, to: string) => void;
};

type EventHandler<K extends keyof AnimationFSMEvents> = AnimationFSMEvents[K];

export class AnimationFSM {
	private readonly states: Map<string, AnimationState>;
	private readonly transitions: Set<string>;
	private currentStateName: string;
	private currentFrameIndex: number;
	private elapsed: number;
	private listeners: Map<string, Set<(...args: unknown[]) => void>>;

	constructor(private readonly config: AnimationFSMConfig) {
		this.states = new Map();
		this.transitions = new Set();
		this.listeners = new Map();
		this.currentFrameIndex = 0;
		this.elapsed = 0;

		for (const state of config.states) {
			this.states.set(state.name, state);
		}

		for (const t of config.transitions) {
			this.transitions.add(`${t.from}->${t.to}`);
		}

		if (!this.states.has(config.initialState)) {
			throw new Error(`Initial state "${config.initialState}" not found in states`);
		}

		this.currentStateName = config.initialState;
	}

	/** Get the current state name */
	get state(): string {
		return this.currentStateName;
	}

	/** Get the current frame index within the active state's frame sequence */
	get frameIndex(): number {
		return this.currentFrameIndex;
	}

	/** Get the current frame value from the active state's frame sequence */
	get currentFrame(): number {
		const state = this.states.get(this.currentStateName);
		if (!state) return 0;
		return state.frames[this.currentFrameIndex] ?? 0;
	}

	/** Check if a transition from the current state to the target is allowed */
	canTransitionTo(targetState: string): boolean {
		if (!this.states.has(targetState)) return false;
		return (
			this.transitions.has(`${this.currentStateName}->${targetState}`) ||
			this.transitions.has(`*->${targetState}`)
		);
	}

	/** Transition to a new state. Throws if the transition is not allowed. */
	transitionTo(targetState: string): void {
		if (!this.canTransitionTo(targetState)) {
			throw new Error(
				`Transition from "${this.currentStateName}" to "${targetState}" is not allowed`,
			);
		}

		const previousState = this.currentStateName;
		this.currentStateName = targetState;
		this.currentFrameIndex = 0;
		this.elapsed = 0;

		this.emit("transition", previousState, targetState);
	}

	/**
	 * Update the animation by the given delta time (in seconds).
	 * Call this from your render loop / ticker.
	 */
	update(deltaSeconds: number): void {
		const state = this.states.get(this.currentStateName);
		if (!state || state.frames.length === 0) return;

		const fps = state.fps ?? 12;
		const frameDuration = 1 / fps;

		this.elapsed += deltaSeconds;

		while (this.elapsed >= frameDuration) {
			this.elapsed -= frameDuration;
			this.currentFrameIndex++;

			if (this.currentFrameIndex >= state.frames.length) {
				if (state.loop) {
					this.currentFrameIndex = 0;
				} else {
					this.currentFrameIndex = state.frames.length - 1;
					this.emit("complete", this.currentStateName);
					return;
				}
			}
		}
	}

	/** Register an event listener */
	on<K extends keyof AnimationFSMEvents>(event: K, handler: EventHandler<K>): void {
		if (!this.listeners.has(event)) {
			this.listeners.set(event, new Set());
		}
		this.listeners.get(event)?.add(handler as (...args: unknown[]) => void);
	}

	/** Remove an event listener */
	off<K extends keyof AnimationFSMEvents>(event: K, handler: EventHandler<K>): void {
		this.listeners.get(event)?.delete(handler as (...args: unknown[]) => void);
	}

	private emit(event: string, ...args: unknown[]): void {
		const handlers = this.listeners.get(event);
		if (!handlers) return;
		for (const handler of handlers) {
			handler(...args);
		}
	}
}
