import { describe, expect, it } from "vitest";
import { ErrorType } from "../shared/index.js";
import { classifyError } from "./error-classification.js";

describe("classifyError", () => {
	it("returns WONT_DO for timeout with no input activity", () => {
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: null,
				wasTimeout: true,
				hadInputActivity: false,
			}),
		).toBe(ErrorType.WONT_DO);
	});

	it("returns STRUGGLE_TIMEOUT for timeout with input activity", () => {
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: null,
				wasTimeout: true,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.STRUGGLE_TIMEOUT);
	});

	it("returns FACT for answer within ±2 of correct", () => {
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: 6,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.FACT);
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: 10,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.FACT);
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: 7,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.FACT);
	});

	it("returns STRATEGY for answer far from correct", () => {
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: 15,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.STRATEGY);
	});

	it("returns WONT_DO for null answer without timeout", () => {
		expect(
			classifyError({
				correctAnswer: 8,
				submittedAnswer: null,
				wasTimeout: false,
				hadInputActivity: false,
			}),
		).toBe(ErrorType.WONT_DO);
	});

	it("returns FACT for answer exactly ±2 from correct", () => {
		expect(
			classifyError({
				correctAnswer: 5,
				submittedAnswer: 3,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.FACT);
		expect(
			classifyError({
				correctAnswer: 5,
				submittedAnswer: 7,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.FACT);
	});

	it("returns STRATEGY for answer ±3 or more from correct", () => {
		expect(
			classifyError({
				correctAnswer: 5,
				submittedAnswer: 2,
				wasTimeout: false,
				hadInputActivity: true,
			}),
		).toBe(ErrorType.STRATEGY);
	});
});
