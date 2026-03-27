/**
 * Tutorial state hook.
 *
 * Manages tutorial step progression based on game events.
 * The tutorial always plays on map 0 of each ascension —
 * display gating is handled by generateRunMap and BattlePage,
 * not by persisted completion state.
 */

import { useCallback, useEffect, useState } from "react";
import { useGameStore } from "../../state/game-store.js";
import type { TutorialStep } from "./TutorialOverlay.js";

/** Step order for automatic progression. */
const STEP_ORDER: TutorialStep[] = [
	"tap-card",
	"type-answer",
	"see-result",
	"show-intent",
	"show-hints",
	"free-play",
	"complete",
];

export function useTutorial(enabled = true) {
	const [tutorialActive, setTutorialActive] = useState(enabled);
	const [currentStep, setCurrentStep] = useState<TutorialStep>("tap-card");

	const answerOverlayOpen = useGameStore((s) => s.answerOverlayOpen);

	// Advance to the next step in order
	const advanceStep = useCallback(() => {
		setCurrentStep((prev) => {
			const idx = STEP_ORDER.indexOf(prev);
			const next = STEP_ORDER[idx + 1] ?? "complete";
			if (next === "complete") {
				setTutorialActive(false);
			}
			return next;
		});
	}, []);

	// Step 1→2: When answer overlay opens, advance from "tap-card" to "type-answer"
	useEffect(() => {
		if (tutorialActive && currentStep === "tap-card" && answerOverlayOpen) {
			setCurrentStep("type-answer");
		}
	}, [tutorialActive, currentStep, answerOverlayOpen]);

	// Step 2→3: When answer overlay closes (answer submitted), advance to "see-result"
	useEffect(() => {
		if (tutorialActive && currentStep === "type-answer" && !answerOverlayOpen) {
			setCurrentStep("see-result");
		}
	}, [tutorialActive, currentStep, answerOverlayOpen]);

	// Handle timed step advancement
	const handleStepSeen = useCallback(
		(step: TutorialStep) => {
			if (step === currentStep) {
				advanceStep();
			}
		},
		[currentStep, advanceStep],
	);

	/** Skip tutorial for this run. */
	const skipTutorial = useCallback(() => {
		setTutorialActive(false);
		setCurrentStep("complete");
	}, []);

	return {
		tutorialActive,
		currentStep,
		handleStepSeen,
		skipTutorial,
	};
}
