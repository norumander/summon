import { describe, expect, it } from "vitest";
import {
	AnswerPosition,
	ErrorType,
	OperationType,
	type Problem,
	RoomType,
	STAR_AWARDS,
	Tier,
} from "../shared/index.js";
import { initErrorCorrection } from "./error-correction.js";
import { processCardPlay } from "./game-flow.js";

function makeProblem(overrides: Partial<Problem> = {}): Problem {
	return {
		problemId: "prob-1",
		problemText: "3 + 5 = ?",
		operationType: OperationType.ADD_BASIC,
		tier: Tier.ADDITION_BASIC,
		operandA: 3,
		operandB: 5,
		answerPosition: AnswerPosition.RESULT,
		correctAnswer: 8,
		...overrides,
	};
}

describe("processCardPlay", () => {
	const baseParams = {
		studentId: "student-1",
		sessionId: "session-1",
		roomType: RoomType.ENCOUNTER as RoomType,
		tier: Tier.ADDITION_BASIC as Tier,
		isErrorCorrection: false,
		intentMatched: false,
		ecState: initErrorCorrection(),
		enemyHearts: 15,
	};

	it("processes a correct answer", () => {
		const result = processCardPlay({
			...baseParams,
			problem: makeProblem(),
			submittedAnswer: 8,
			responseTimeMs: 3000,
			hadInputActivity: true,
			wasTimeout: false,
		});

		expect(result.isCorrect).toBe(true);
		expect(result.damage).toBeGreaterThan(0);
		expect(result.starsAwarded).toBe(STAR_AWARDS.ENCOUNTER_FIRST_ATTEMPT);
		expect(result.errorType).toBeNull();
		expect(result.answerLogEntry.isCorrect).toBe(true);
	});

	it("processes an incorrect answer with error classification", () => {
		const result = processCardPlay({
			...baseParams,
			problem: makeProblem(),
			submittedAnswer: 7, // within ±2 → FACT error
			responseTimeMs: 5000,
			hadInputActivity: true,
			wasTimeout: false,
		});

		expect(result.isCorrect).toBe(false);
		expect(result.damage).toBe(0);
		expect(result.starsAwarded).toBe(0);
		expect(result.errorType).toBe(ErrorType.FACT);
	});

	it("processes a timeout with no input as WONT_DO", () => {
		const result = processCardPlay({
			...baseParams,
			problem: makeProblem(),
			submittedAnswer: null,
			responseTimeMs: 45000,
			hadInputActivity: false,
			wasTimeout: true,
		});

		expect(result.isCorrect).toBe(false);
		expect(result.errorType).toBe(ErrorType.WONT_DO);
		expect(result.answerLogEntry.wasTimeout).toBe(true);
	});

	it("processes a timeout with input as STRUGGLE_TIMEOUT", () => {
		const result = processCardPlay({
			...baseParams,
			problem: makeProblem(),
			submittedAnswer: null,
			responseTimeMs: 45000,
			hadInputActivity: true,
			wasTimeout: true,
		});

		expect(result.errorType).toBe(ErrorType.STRUGGLE_TIMEOUT);
		expect(result.answerLogEntry.hadInputActivity).toBe(true);
	});

	it("detects enemy defeat", () => {
		const result = processCardPlay({
			...baseParams,
			intentMatched: true,
			enemyHearts: 2,
			problem: makeProblem(),
			submittedAnswer: 8,
			responseTimeMs: 2000,
			hadInputActivity: true,
			wasTimeout: false,
		});

		expect(result.enemyDefeated).toBe(true);
	});

	it("awards 2 stars for mystery room first attempt", () => {
		const result = processCardPlay({
			...baseParams,
			roomType: RoomType.MYSTERY,
			problem: makeProblem(),
			submittedAnswer: 8,
			responseTimeMs: 2000,
			hadInputActivity: true,
			wasTimeout: false,
		});

		expect(result.starsAwarded).toBe(STAR_AWARDS.MYSTERY_FIRST_ATTEMPT);
	});

	it("builds a complete answer log entry", () => {
		const result = processCardPlay({
			...baseParams,
			problem: makeProblem(),
			submittedAnswer: 8,
			responseTimeMs: 3500,
			hadInputActivity: true,
			wasTimeout: false,
		});

		const entry = result.answerLogEntry;
		expect(entry.studentId).toBe("student-1");
		expect(entry.sessionId).toBe("session-1");
		expect(entry.problemId).toBe("prob-1");
		expect(entry.problemText).toBe("3 + 5 = ?");
		expect(entry.operationType).toBe(OperationType.ADD_BASIC);
		expect(entry.tier).toBe(Tier.ADDITION_BASIC);
		expect(entry.operandA).toBe(3);
		expect(entry.operandB).toBe(5);
		expect(entry.correctAnswer).toBe(8);
		expect(entry.submittedAnswer).toBe(8);
		expect(entry.responseTimeMs).toBe(3500);
		expect(entry.roomType).toBe(RoomType.ENCOUNTER);
	});
});
