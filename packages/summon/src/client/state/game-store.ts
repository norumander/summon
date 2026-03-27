/**
 * Zustand Game Store
 *
 * Runtime game state — serializable, optimistic updates with server reconciliation.
 * Source of truth while playing. Hydrated from server on login.
 */

import { create } from "zustand";
import {
	type Card,
	type ErrorCorrectionEntry,
	type MapNode,
	type Problem,
	RoomType,
	type RunMap,
	type SRSEntry,
	type SessionState,
	type StudentProgressState,
	SyncStatus,
	Tier,
	type TierMasteryState,
} from "../../shared/index.js";

/** Answer submission result. */
export interface AnswerResult {
	isCorrect: boolean;
	wasFirstAttempt: boolean;
	damage: number;
	starsAwarded: number;
	enemyDefeated: boolean;
}

/** The complete game store state. */
export interface GameStoreState {
	// Auth
	isAuthenticated: boolean;
	userId: string | null;
	displayName: string | null;
	email: string | null;
	avatarIndex: number;
	gradeLevel: number;
	isNewUser: boolean;

	// Progress
	progress: StudentProgressState | null;

	// Session
	session: SessionState | null;
	runMap: RunMap | null;

	// Ascension
	selectedAscensionId: number;
	currentMapIndex: number; // 0, 1, or 2 within the ascension
	clearedAscensionIds: number[];

	// Combat (single-card flow — ADR-006)
	enemyHearts: number;
	enemyMaxHearts: number;
	hand: Card[];
	roomType: RoomType;
	currentTier: Tier;

	// Comparison challenge (ADR-007)
	comparisonChallenge: { targetNumber: number; operator: string; displayText: string } | null;
	comparisonMatchHistory: boolean[];
	hintedCardIndices: number[];

	// Adaptive difficulty (ADR-008)
	hintDifficulty: "easy" | "medium" | "hard";

	// Stars
	starsEarned: number;
	starsPossible: number;

	// Error correction
	errorCorrectionQueue: ErrorCorrectionEntry[];

	// SRS
	srsQueue: SRSEntry[];

	// Massed practice
	massedPracticeActive: boolean;
	massedPracticeRemaining: number;

	// Run phase
	runPhase: "map" | "fight" | "victory" | "tutorial";

	// Tutorial state
	tutorialPhase: "model" | "lead" | "test" | "complete";
	tutorialDepth: "confident" | "learning" | "struggling" | "first";
	tutorialProblemIndex: number;
	tutorialProblemsInPhase: number;
	tutorialEnemyHearts: number;
	tutorialEnemyMaxHearts: number;
	inTutorialLead: boolean;
	/** Stats from the just-completed encounter (shown in victory popup) */
	lastEncounterStats: {
		starsEarned: number;
		problemsAnswered: number;
		correctFirstAttempt: number;
	} | null;

	// Sync
	syncStatus: SyncStatus;
	pendingEventCount: number;

	// UI state
	selectedCardIndex: number | null;
	answerOverlayOpen: boolean;
	currentProblem: Problem | null;
}

/** Game store actions. */
export interface GameStoreActions {
	// Auth
	setAuth: (user: {
		userId: string;
		email: string;
		displayName: string;
		avatarIndex: number;
		gradeLevel: number;
		isNewUser: boolean;
	}) => void;
	clearAuth: () => void;

	// Progress
	setProgress: (progress: StudentProgressState) => void;
	updateTierMastery: (tier: Tier, mastery: TierMasteryState) => void;

	// Session
	startSession: (session: SessionState, runMap: RunMap) => void;
	endSession: () => void;

	// Combat (single-card flow)
	startEncounter: (node: MapNode, tier: Tier) => void;
	setHand: (cards: Card[]) => void;
	selectCard: (index: number | null) => void;
	openAnswerOverlay: (problem: Problem) => void;
	closeAnswerOverlay: () => void;
	applyAnswerResult: (result: AnswerResult) => void;
	removeCardFromHand: (index: number) => void;

	// Comparison challenge
	setComparisonChallenge: (challenge: GameStoreState["comparisonChallenge"]) => void;
	recordComparisonMatch: (matched: boolean) => void;
	setHintedCards: (indices: number[]) => void;

	// Map navigation
	completeCurrentNode: () => void;
	advanceToNode: (nodeId: number) => void;
	goToMap: () => void;

	// Tutorial
	startTutorial: (config: {
		depth: string;
		modelCount: number;
		leadCount: number;
		testCount: number;
		enemyHearts: number;
	}) => void;
	advanceTutorialProblem: () => void;
	advanceTutorialPhase: () => void;
	completeTutorial: () => void;
	applyTutorialDamage: (damage: number) => void;

	// Ascension
	selectAscension: (id: number) => void;
	advanceMap: () => void;
	clearAscension: (id: number) => void;

	// Sync
	setSyncStatus: (status: SyncStatus) => void;
	setPendingEventCount: (count: number) => void;

	// Placement
	seedPlacementMastery: (passedTiers: Tier[]) => void;
	resetPlacement: () => void;

	// Reset
	reset: () => void;
}

const initialState: GameStoreState = {
	isAuthenticated: false,
	userId: null,
	displayName: null,
	email: null,
	avatarIndex: 0,
	gradeLevel: 1,
	isNewUser: false,

	progress: null,
	session: null,
	runMap: null,

	selectedAscensionId: 1,
	currentMapIndex: 0,
	clearedAscensionIds: [],

	enemyHearts: 0,
	enemyMaxHearts: 0,
	hand: [],
	roomType: RoomType.ENCOUNTER,
	currentTier: Tier.ADDITION_BASIC,

	comparisonChallenge: null,
	comparisonMatchHistory: [],
	hintedCardIndices: [],
	hintDifficulty: "easy" as const,

	starsEarned: 0,
	starsPossible: 0,

	errorCorrectionQueue: [],
	srsQueue: [],

	massedPracticeActive: false,
	massedPracticeRemaining: 0,

	runPhase: "map" as const,
	lastEncounterStats: null,

	tutorialPhase: "complete" as const,
	tutorialDepth: "first" as const,
	tutorialProblemIndex: 0,
	tutorialProblemsInPhase: 0,
	tutorialEnemyHearts: 0,
	tutorialEnemyMaxHearts: 0,
	inTutorialLead: false,

	syncStatus: SyncStatus.ONLINE_SYNCED,
	pendingEventCount: 0,

	selectedCardIndex: null,
	answerOverlayOpen: false,
	currentProblem: null,
};

export const useGameStore = create<GameStoreState & GameStoreActions>((set) => ({
	...initialState,

	setAuth: (user) =>
		set({
			isAuthenticated: true,
			userId: user.userId,
			email: user.email,
			displayName: user.displayName,
			avatarIndex: user.avatarIndex,
			gradeLevel: user.gradeLevel,
			isNewUser: user.isNewUser,
		}),

	clearAuth: () =>
		set({
			isAuthenticated: false,
			userId: null,
			displayName: null,
			email: null,
			avatarIndex: 0,
			gradeLevel: 1,
			isNewUser: false,
		}),

	setProgress: (progress) => set({ progress }),

	updateTierMastery: (tier, mastery) =>
		set((state) => {
			if (!state.progress) return {};
			return {
				progress: {
					...state.progress,
					tierMastery: {
						...state.progress.tierMastery,
						[tier]: mastery,
					},
				},
			};
		}),

	startSession: (session, runMap) =>
		set({
			session,
			runMap,
			starsEarned: 0,
			starsPossible: 0,
		}),

	endSession: () =>
		set({
			session: null,
			runMap: null,
			hand: [],
			selectedCardIndex: null,
			answerOverlayOpen: false,
			currentProblem: null,
		}),

	startEncounter: (node, tier) =>
		set({
			enemyHearts: node.enemyHearts,
			enemyMaxHearts: node.enemyHearts,
			hand: [],
			roomType: node.type === "mystery" ? RoomType.MYSTERY : RoomType.ENCOUNTER,
			currentTier: tier,
			comparisonChallenge: null,
			hintedCardIndices: [],
			selectedCardIndex: null,
			answerOverlayOpen: false,
			currentProblem: null,
			runPhase: "fight" as const,
			lastEncounterStats: null,
		}),

	setHand: (cards) => set({ hand: cards }),

	selectCard: (index) => set({ selectedCardIndex: index }),

	openAnswerOverlay: (problem) =>
		set({
			answerOverlayOpen: true,
			currentProblem: problem,
		}),

	closeAnswerOverlay: () =>
		set({
			answerOverlayOpen: false,
			currentProblem: null,
			selectedCardIndex: null,
		}),

	applyAnswerResult: (result) =>
		set((state) => ({
			enemyHearts: Math.max(0, state.enemyHearts - result.damage),
			starsEarned: state.starsEarned + result.starsAwarded,
			starsPossible: state.starsPossible + (state.roomType === RoomType.MYSTERY ? 2 : 1),
			answerOverlayOpen: false,
			currentProblem: null,
			selectedCardIndex: null,
		})),

	removeCardFromHand: (index) =>
		set((state) => ({
			hand: state.hand.filter((_, i) => i !== index),
		})),

	completeCurrentNode: () =>
		set((state) => {
			if (!state.runMap) return {};
			const currentId = state.runMap.currentNodeId;
			const updatedNodes = state.runMap.nodes.map((n) =>
				n.id === currentId ? { ...n, completed: true } : n,
			);
			return {
				runMap: { ...state.runMap, nodes: updatedNodes },
				runPhase: "victory" as const,
				lastEncounterStats: {
					starsEarned: state.starsEarned,
					problemsAnswered: state.starsPossible,
					correctFirstAttempt: state.starsEarned, // simplified
				},
			};
		}),

	advanceToNode: (nodeId) =>
		set((state) => {
			if (!state.runMap) return {};
			return {
				runMap: { ...state.runMap, currentNodeId: nodeId },
				runPhase: "fight" as const,
				lastEncounterStats: null,
			};
		}),

	goToMap: () => set({ runPhase: "map" as const, lastEncounterStats: null }),

	setComparisonChallenge: (challenge) =>
		set({ comparisonChallenge: challenge, hintedCardIndices: [] }),

	recordComparisonMatch: (matched) =>
		set((state) => ({
			comparisonMatchHistory: [...state.comparisonMatchHistory, matched],
		})),

	setHintedCards: (indices) => set({ hintedCardIndices: indices }),

	startTutorial: (config) =>
		set({
			runPhase: "tutorial" as const,
			tutorialPhase: "model" as const,
			tutorialDepth: config.depth as "confident" | "learning" | "struggling" | "first",
			tutorialProblemIndex: 0,
			tutorialProblemsInPhase: config.modelCount,
			tutorialEnemyHearts: config.enemyHearts,
			tutorialEnemyMaxHearts: config.enemyHearts,
			inTutorialLead: false,
		}),

	advanceTutorialProblem: () =>
		set((state) => {
			const next = state.tutorialProblemIndex + 1;
			if (next >= state.tutorialProblemsInPhase) {
				// Phase complete — will be handled by advanceTutorialPhase
				return { tutorialProblemIndex: next };
			}
			return { tutorialProblemIndex: next };
		}),

	advanceTutorialPhase: () =>
		set((state) => {
			switch (state.tutorialPhase) {
				case "model": {
					// Skip lead if leadCount is 0 (confident depth)
					const leadCount =
						state.tutorialDepth === "confident"
							? 0
							: state.tutorialDepth === "learning"
								? 2
								: state.tutorialDepth === "struggling"
									? 3
									: 2;
					if (leadCount === 0) {
						const testCount = state.tutorialDepth === "confident" ? 1 : 2;
						return {
							tutorialPhase: "test" as const,
							tutorialProblemIndex: 0,
							tutorialProblemsInPhase: testCount,
							inTutorialLead: false,
						};
					}
					return {
						tutorialPhase: "lead" as const,
						tutorialProblemIndex: 0,
						tutorialProblemsInPhase: leadCount,
						inTutorialLead: true,
					};
				}
				case "lead": {
					const testCount = state.tutorialDepth === "confident" ? 1 : 2;
					return {
						tutorialPhase: "test" as const,
						tutorialProblemIndex: 0,
						tutorialProblemsInPhase: testCount,
						inTutorialLead: false,
					};
				}
				case "test":
					return {
						tutorialPhase: "complete" as const,
						inTutorialLead: false,
					};
				default:
					return {};
			}
		}),

	completeTutorial: () =>
		set((state) => {
			// Mark tutorial node as completed and stay on it so the map
			// shows it as done. If no tutorial node exists, keep currentNodeId.
			const tutorialNode = state.runMap?.nodes.find((n) => n.type === "tutorial");
			const updatedMap = state.runMap
				? {
						...state.runMap,
						nodes: state.runMap.nodes.map((n) =>
							n.type === "tutorial" ? { ...n, completed: true } : n,
						),
						currentNodeId: tutorialNode?.id ?? state.runMap.currentNodeId,
					}
				: state.runMap;

			return {
				tutorialPhase: "complete" as const,
				runPhase: "map" as const,
				inTutorialLead: false,
				lastEncounterStats: null,
				runMap: updatedMap,
			};
		}),

	applyTutorialDamage: (damage) =>
		set((state) => ({
			tutorialEnemyHearts: Math.max(0, state.tutorialEnemyHearts - damage),
		})),

	selectAscension: (id) => set({ selectedAscensionId: id, currentMapIndex: 0 }),
	advanceMap: () => set((state) => ({ currentMapIndex: state.currentMapIndex + 1 })),
	clearAscension: (id) =>
		set((state) => ({
			clearedAscensionIds: state.clearedAscensionIds.includes(id)
				? state.clearedAscensionIds
				: [...state.clearedAscensionIds, id],
		})),

	setSyncStatus: (status) => set({ syncStatus: status }),
	setPendingEventCount: (count) => set({ pendingEventCount: count }),

	seedPlacementMastery: (passedTiers) =>
		set((state) => {
			// Initialize progress if it doesn't exist yet (new user taking placement before first game)
			const progress = state.progress ?? {
				studentId: state.userId ?? "unknown",
				tierMastery: {},
				currentActiveTier: Tier.ADDITION_BASIC,
				totalProblemsAttempted: 0,
				totalSessions: 0,
				updatedAt: new Date().toISOString(),
			};

			const newMastery = { ...progress.tierMastery };
			const syntheticWindow = Array(20).fill(true) as boolean[];

			for (const tier of passedTiers) {
				newMastery[tier] = {
					accuracyWindow: [...syntheticWindow],
					isMastered: true,
					masteredAt: new Date().toISOString(),
					regressionFlag: false,
				};
			}

			const tierOrder = [
				Tier.ADDITION_BASIC, Tier.ADDITION_ADVANCED, Tier.MISSING_ADDEND,
				Tier.SUBTRACTION_BASIC, Tier.SUBTRACTION_ADVANCED, Tier.MIXED,
			];
			const highestPassedIndex = Math.max(
				...passedTiers.map((t) => tierOrder.indexOf(t)),
			);
			const nextTier =
				tierOrder[highestPassedIndex + 1] ?? tierOrder[highestPassedIndex];

			const ascensionIds = passedTiers.map((t) => Number(t));
			const newCleared = [
				...new Set([...state.clearedAscensionIds, ...ascensionIds]),
			];

			return {
				progress: {
					...progress,
					tierMastery: newMastery,
					currentActiveTier: nextTier,
				},
				clearedAscensionIds: newCleared,
			};
		}),

	resetPlacement: () =>
		set((state) => {
			if (!state.progress) return {};

			return {
				progress: {
					...state.progress,
					tierMastery: {},
					currentActiveTier: Tier.ADDITION_BASIC,
				},
				clearedAscensionIds: [],
			};
		}),

	reset: () => set(initialState),
}));
