import type {
	AnswerPosition,
	ECStep,
	ErrorType,
	OperationType,
	RoomType,
	ShapeType,
	Tier,
} from "./enums.js";

/** A math problem attached to a card. */
export interface Problem {
	/** Unique ID for this problem instance */
	problemId: string;
	/** Display text (e.g., "3 + 5 = ?") */
	problemText: string;
	/** The operation type */
	operationType: OperationType;
	/** The tier this problem belongs to */
	tier: Tier;
	/** First operand */
	operandA: number;
	/** Second operand */
	operandB: number;
	/** Which position the student solves for */
	answerPosition: AnswerPosition;
	/** The correct answer */
	correctAnswer: number;
}

/** A card in the player's hand. */
export interface Card {
	/** The problem attached to this card */
	problem: Problem;
	/** Shape type for shape matching */
	shape: ShapeType;
	/** Energy cost to play (always 1 in V1) */
	cost: number;
	/** Current error correction step */
	ecStep: ECStep;
	/** Whether this card is from the error correction queue */
	isErrorCorrection: boolean;
	/** Whether this card is from the massed practice block */
	isMassedPractice: boolean;
}

/** An answer log entry — every answer (correct and incorrect) is logged. */
export interface AnswerLogEntry {
	answerId: string;
	studentId: string;
	sessionId: string;
	problemId: string;
	problemText: string;
	operationType: OperationType;
	tier: Tier;
	operandA: number;
	operandB: number;
	answerPosition: AnswerPosition;
	correctAnswer: number;
	submittedAnswer: number | null;
	isCorrect: boolean;
	wasFirstAttempt: boolean;
	wasTimeout: boolean;
	hadInputActivity: boolean;
	responseTimeMs: number;
	errorTypeInferred: ErrorType | null;
	roomType: RoomType;
	ecStep: ECStep;
	ecStepUpdatedAt: string;
	createdAt: string;
}

/** Mastery state for a single tier. */
export interface TierMasteryState {
	/** Rolling accuracy window (last 20 problem results: true = correct, false = incorrect) */
	accuracyWindow: boolean[];
	/** Whether this tier is mastered */
	isMastered: boolean;
	/** When mastery was achieved (ISO 8601) */
	masteredAt: string | null;
	/** Whether regression has been detected */
	regressionFlag: boolean;
}

/** Full student progress state. */
export interface StudentProgressState {
	studentId: string;
	/** Map of tier → mastery state */
	tierMastery: Partial<Record<Tier, TierMasteryState>>;
	/** The current active (highest unlocked) tier */
	currentActiveTier: Tier;
	totalProblemsAttempted: number;
	totalSessions: number;
	updatedAt: string;
}

/** SRS entry for spaced repetition scheduling. */
export interface SRSEntry {
	srsId: string;
	studentId: string;
	operationType: OperationType;
	tier: Tier;
	intervalDays: number;
	easeFactor: number;
	nextDueAt: string;
	lastReviewedAt: string;
	consecutiveCorrect: number;
}

/** Error correction tracking state for a single problem instance. */
export interface ErrorCorrectionEntry {
	problemId: string;
	problem: Problem;
	ecStep: ECStep;
	/** Card-draw events since the model was shown */
	drawEventsSinceModel: number;
	/** Card-draw events since the test step passed */
	drawEventsSinceTest: number;
}

/** Session state for a single game run. */
export interface SessionState {
	sessionId: string;
	studentId: string;
	runSeed: string;
	startedAt: string;
	endedAt: string | null;
	problemsAttempted: number;
	problemsCorrectFirstAttempt: number;
	problemsCorrectAfterCorrection: number;
	starsEarned: number;
	starsPossible: number;
	tierUnlockThreshold: number;
	tierUnlockedThisSession: Tier | null;
	encountersCompleted: number;
	mysteryRoomsAttempted: number;
	mysteryRoomsBonusStars: number;
	perfectDodge: boolean;
}

/** Learning state snapshot — input to the problem generator. */
export interface LearningStateSnapshot {
	/** Current student progress */
	progress: StudentProgressState;
	/** Active error correction entries */
	errorCorrectionQueue: ErrorCorrectionEntry[];
	/** SRS entries due for review */
	srsDueItems: SRSEntry[];
	/** Problems already seen this session (for repeat limiting) */
	sessionProblemCounts: Map<string, number>;
	/** Current hand (for no-duplicate check) */
	currentHand: Problem[];
	/** Whether massed practice block is active */
	massedPracticeActive: boolean;
	/** Remaining massed practice problems in current block */
	massedPracticeRemaining: number;
	/** Massed practice draw counter (for draw floor enforcement) */
	massedPracticeDrawCount: number;
	/** Total draw count in current 5-draw window (for draw floor) */
	recentDrawCount: number;
	/** Recent answer history for high-mistake detection */
	recentAnswers: AnswerLogEntry[];
	/** Enemy shape pattern for shape satisfaction (null if dormant) */
	enemyShapePattern: ShapeType[] | null;
	/** Shapes already matched this turn */
	matchedShapes: ShapeType[];
}

/** A node on the run map. */
export interface MapNode {
	id: number;
	type: "fight" | "mystery" | "boss" | "tutorial";
	enemyHp: number;
	/** Shape pattern for this encounter (null for Tiers 1–2) */
	shapePattern: ShapeType[] | null;
	/** Connected node IDs (for branching) */
	nextNodes: number[];
	/** Whether the player has completed this node */
	completed: boolean;
}

/** The full run map. */
export interface RunMap {
	nodes: MapNode[];
	currentNodeId: number;
	seed: string;
}

/** State hydration payload from GET /game/state. */
export interface StateHydrationPayload {
	progress: StudentProgressState;
	answerLog: AnswerLogEntry[];
	srsQueue: SRSEntry[];
	errorCorrectionQueue: ErrorCorrectionEntry[];
}

/** Correction returned by the server after sync validation. */
export interface SyncCorrection {
	type: "mastery_override" | "tier_unlock_reverted";
	tier: Tier;
	serverValue: boolean;
	message: string;
}

/** Response from POST /game/sync. */
export interface SyncResponse {
	success: boolean;
	lastSyncedEventId: string;
	corrections?: SyncCorrection[];
}
