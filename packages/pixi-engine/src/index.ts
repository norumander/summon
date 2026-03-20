export { AnimationFSM } from "./animation-fsm.js";
export type {
	AnimationState,
	AnimationTransition,
	AnimationFSMConfig,
	AnimationFSMEvents,
} from "./animation-fsm.js";

/**
 * ECS stub — not yet implemented in V1.
 * Will be extracted when entity management patterns emerge.
 */
export function createECS(): never {
	throw new Error("ECS is not yet implemented");
}

/**
 * Tilemap loader stub — not yet implemented in V1.
 */
export function loadTiledMap(_path: string): never {
	throw new Error("Tilemap loader is not yet implemented");
}
