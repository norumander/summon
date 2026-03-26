/**
 * Number-to-word conversion and audio clip ID helpers.
 *
 * Maps numbers 1-20 to English words and generates standardized
 * clip IDs for problems, sentences, and counting narration.
 */

const WORDS = [
	"",
	"one",
	"two",
	"three",
	"four",
	"five",
	"six",
	"seven",
	"eight",
	"nine",
	"ten",
	"eleven",
	"twelve",
	"thirteen",
	"fourteen",
	"fifteen",
	"sixteen",
	"seventeen",
	"eighteen",
	"nineteen",
	"twenty",
];

export function numberToWord(n: number): string {
	if (n < 1 || n > 20) throw new RangeError(`numberToWord: ${n} out of range 1-20`);
	return WORDS[n];
}

export function problemToClipId(
	a: number,
	op: "plus" | "minus",
	b: number,
	total?: number,
): string {
	if (a === 0 && total !== undefined) {
		return `problems/what_${op}_${b}_equals_${total}`;
	}
	return `problems/${a}_${op}_${b}`;
}

export function sentenceToClipId(
	a: number,
	op: "plus" | "minus",
	b: number,
	answer: number,
	isMissingAddend = false,
): string {
	if (isMissingAddend) {
		return `sentences/the_answer_is_${answer}`;
	}
	return `sentences/${a}_${op}_${b}_is_${answer}`;
}

export function countingClipId(n: number): string {
	return `counting/${numberToWord(n)}`;
}
