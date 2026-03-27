/** Math operation types corresponding to the 6 pedagogical tiers. */
export enum OperationType {
	ADD_BASIC = "ADD_BASIC",
	ADD_ADVANCED = "ADD_ADVANCED",
	MISSING_ADDEND = "MISSING_ADDEND",
	SUB_BASIC = "SUB_BASIC",
	SUB_ADVANCED = "SUB_ADVANCED",
	MIXED = "MIXED",
}

/** Pedagogical tiers — unlock sequentially. */
export enum Tier {
	ADDITION_BASIC = 1,
	ADDITION_ADVANCED = 2,
	MISSING_ADDEND = 3,
	SUBTRACTION_BASIC = 4,
	SUBTRACTION_ADVANCED = 5,
	MIXED = 6,
}

/** Error correction protocol steps (DI-3). */
export enum ECStep {
	NONE = "NONE",
	MODEL_SHOWN = "MODEL_SHOWN",
	TEST_PASSED = "TEST_PASSED",
	DELAYED_TEST_PASSED = "DELAYED_TEST_PASSED",
}

/** Error classification heuristics for incorrect answers. */
export enum ErrorType {
	/** Wrong answer within ±2 of correct */
	FACT = "FACT",
	/** Systematic wrong answer pattern across a subset */
	COMPONENT = "COMPONENT",
	/** Wrong answer not close and not systematic */
	STRATEGY = "STRATEGY",
	/** Timeout with no input activity */
	WONT_DO = "WONT_DO",
	/** Timeout with keypress activity detected */
	STRUGGLE_TIMEOUT = "STRUGGLE_TIMEOUT",
}

/** Room types in a run. */
export enum RoomType {
	ENCOUNTER = "ENCOUNTER",
	MYSTERY = "MYSTERY",
}

/** Which position in the equation the student must solve for. */
export enum AnswerPosition {
	/** a + b = ? or a - b = ? */
	RESULT = "RESULT",
	/** ? + b = c (missing addend) */
	LEFT = "LEFT",
	/** a + ? = c (missing addend) */
	RIGHT = "RIGHT",
}

/** Card shape types for the shape matching system (legacy — being removed). */
export enum ShapeType {
	TRIANGLE_RIGHT = "TRIANGLE_RIGHT",
	SPLIT_CIRCLE = "SPLIT_CIRCLE",
	TRIANGLE_LEFT = "TRIANGLE_LEFT",
	DOUBLE_TRIANGLE = "DOUBLE_TRIANGLE",
}

/** Identity provider types. V1: Google only. */
export enum ProviderName {
	GOOGLE = "GOOGLE",
}

/** Sync status for the network indicator. */
export enum SyncStatus {
	ONLINE_SYNCED = "ONLINE_SYNCED",
	ONLINE_SYNCING = "ONLINE_SYNCING",
	OFFLINE_PENDING = "OFFLINE_PENDING",
}
