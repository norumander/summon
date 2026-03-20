// Game engine modules — pure TypeScript, no framework dependencies.

export { generateProblem, makeProblemKey } from "./problem-generator.js";

export {
	type ErrorCorrectionEntry,
	type ErrorCorrectionState,
	advanceDrawCount,
	getECCardsReadyToDraw,
	initErrorCorrection,
	recordCorrectAnswer,
	recordWrongAnswer,
} from "./error-correction.js";

export {
	type StarGateInput,
	type TierUnlockResult,
	checkRegression,
	checkTierUnlock,
	computeRollingAccuracy,
	updateAccuracyWindow,
} from "./mastery.js";

export {
	type DrawContext,
	type DrawResult,
	type DrawSource,
	drawCard,
} from "./draw-priority.js";

export {
	type CatchUpResult,
	catchUpOverdueItems,
	createSRSEntry,
	updateSRSAfterReview,
} from "./srs.js";

export {
	type CombatState,
	type DamageInput,
	type PlayCardInput,
	type PlayCardResult,
	type StarInput,
	calculateDamage,
	calculateStarAward,
	canPlayCard,
	createCombatState,
	endTurn,
	playCard,
} from "./combat.js";
