import { describe, expect, it } from "vitest";
import { countingClipId, numberToWord, problemToClipId, sentenceToClipId } from "./number-words.js";

describe("numberToWord", () => {
	it("converts 1-20", () => {
		expect(numberToWord(1)).toBe("one");
		expect(numberToWord(10)).toBe("ten");
		expect(numberToWord(15)).toBe("fifteen");
		expect(numberToWord(20)).toBe("twenty");
	});

	it("throws for out of range", () => {
		expect(() => numberToWord(0)).toThrow();
		expect(() => numberToWord(21)).toThrow();
	});
});

describe("problemToClipId", () => {
	it("generates addition clip ID", () => {
		expect(problemToClipId(4, "plus", 4)).toBe("problems/4_plus_4");
	});

	it("generates subtraction clip ID", () => {
		expect(problemToClipId(10, "minus", 3)).toBe("problems/10_minus_3");
	});

	it("generates missing addend clip ID", () => {
		expect(problemToClipId(0, "plus", 3, 8)).toBe("problems/what_plus_3_equals_8");
	});
});

describe("sentenceToClipId", () => {
	it("generates addition sentence ID", () => {
		expect(sentenceToClipId(4, "plus", 4, 8)).toBe("sentences/4_plus_4_is_8");
	});

	it("generates subtraction sentence ID", () => {
		expect(sentenceToClipId(10, "minus", 3, 7)).toBe("sentences/10_minus_3_is_7");
	});

	it("generates missing addend answer ID", () => {
		expect(sentenceToClipId(0, "plus", 3, 5, true)).toBe("sentences/the_answer_is_5");
	});
});

describe("countingClipId", () => {
	it("generates counting clip ID", () => {
		expect(countingClipId(1)).toBe("counting/one");
		expect(countingClipId(8)).toBe("counting/eight");
	});
});
