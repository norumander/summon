import { beforeEach, describe, expect, it } from "vitest";
import { RoomType, SyncStatus, Tier } from "../../shared/index.js";
import { useGameStore } from "./game-store.js";

describe("useGameStore", () => {
	beforeEach(() => {
		useGameStore.getState().reset();
	});

	describe("auth", () => {
		it("starts unauthenticated", () => {
			const state = useGameStore.getState();
			expect(state.isAuthenticated).toBe(false);
			expect(state.userId).toBeNull();
		});

		it("setAuth sets user data", () => {
			useGameStore.getState().setAuth({
				userId: "u1",
				email: "test@example.com",
				displayName: "Test",
				avatarIndex: 2,
				gradeLevel: 1,
				isNewUser: true,
			});

			const state = useGameStore.getState();
			expect(state.isAuthenticated).toBe(true);
			expect(state.userId).toBe("u1");
			expect(state.displayName).toBe("Test");
			expect(state.isNewUser).toBe(true);
		});

		it("clearAuth resets auth state", () => {
			useGameStore.getState().setAuth({
				userId: "u1",
				email: "test@example.com",
				displayName: "Test",
				avatarIndex: 0,
				gradeLevel: 1,
				isNewUser: false,
			});
			useGameStore.getState().clearAuth();

			const state = useGameStore.getState();
			expect(state.isAuthenticated).toBe(false);
			expect(state.userId).toBeNull();
		});
	});

	describe("combat (single-card flow)", () => {
		it("startEncounter sets enemy HP and resets combat state", () => {
			useGameStore.getState().startEncounter(
				{
					id: 0,
					type: "fight",
					enemyHp: 12,
					shapePattern: null,
					nextNodes: [1],
					completed: false,
				},
				Tier.ADDITION_BASIC,
			);

			const state = useGameStore.getState();
			expect(state.enemyHp).toBe(12);
			expect(state.enemyMaxHp).toBe(12);
			expect(state.roomType).toBe(RoomType.ENCOUNTER);
			expect(state.runPhase).toBe("fight");
		});

		it("mystery node sets room type to MYSTERY", () => {
			useGameStore.getState().startEncounter(
				{
					id: 0,
					type: "mystery",
					enemyHp: 18,
					shapePattern: null,
					nextNodes: [1],
					completed: false,
				},
				Tier.ADDITION_BASIC,
			);

			expect(useGameStore.getState().roomType).toBe(RoomType.MYSTERY);
		});

		it("applyAnswerResult updates combat state without energy", () => {
			useGameStore.getState().startEncounter(
				{
					id: 0,
					type: "fight",
					enemyHp: 12,
					shapePattern: null,
					nextNodes: [1],
					completed: false,
				},
				Tier.ADDITION_BASIC,
			);

			useGameStore.getState().applyAnswerResult({
				isCorrect: true,
				wasFirstAttempt: true,
				damage: 3,
				starsAwarded: 1,
				enemyDefeated: false,
			});

			const state = useGameStore.getState();
			expect(state.enemyHp).toBe(9);
			expect(state.starsEarned).toBe(1);
			expect(state.answerOverlayOpen).toBe(false);
		});

		it("applyAnswerResult does not let enemy HP go below 0", () => {
			useGameStore.getState().startEncounter(
				{
					id: 0,
					type: "fight",
					enemyHp: 2,
					shapePattern: null,
					nextNodes: [1],
					completed: false,
				},
				Tier.ADDITION_BASIC,
			);

			useGameStore.getState().applyAnswerResult({
				isCorrect: true,
				wasFirstAttempt: true,
				damage: 5,
				starsAwarded: 1,
				enemyDefeated: true,
			});

			expect(useGameStore.getState().enemyHp).toBe(0);
		});
	});

	describe("comparison challenge", () => {
		it("setComparisonChallenge stores the challenge", () => {
			useGameStore.getState().setComparisonChallenge({
				targetNumber: 7,
				operator: "greater",
				displayText: "Bigger than 7",
			});

			const state = useGameStore.getState();
			expect(state.comparisonChallenge).toBeDefined();
			expect(state.comparisonChallenge!.targetNumber).toBe(7);
		});

		it("recordComparisonMatch appends to history", () => {
			useGameStore.getState().recordComparisonMatch(true);
			useGameStore.getState().recordComparisonMatch(false);
			useGameStore.getState().recordComparisonMatch(true);

			expect(useGameStore.getState().comparisonMatchHistory).toEqual([true, false, true]);
		});

		it("setHintedCards stores indices", () => {
			useGameStore.getState().setHintedCards([1, 3]);
			expect(useGameStore.getState().hintedCardIndices).toEqual([1, 3]);
		});

		it("setComparisonChallenge clears hinted cards", () => {
			useGameStore.getState().setHintedCards([1, 3]);
			useGameStore.getState().setComparisonChallenge({
				targetNumber: 5,
				operator: "less",
				displayText: "Smaller than 5",
			});
			expect(useGameStore.getState().hintedCardIndices).toEqual([]);
		});
	});

	describe("UI state", () => {
		it("selectCard sets selectedCardIndex", () => {
			useGameStore.getState().selectCard(2);
			expect(useGameStore.getState().selectedCardIndex).toBe(2);
		});

		it("selectCard(null) deselects", () => {
			useGameStore.getState().selectCard(2);
			useGameStore.getState().selectCard(null);
			expect(useGameStore.getState().selectedCardIndex).toBeNull();
		});
	});

	describe("sync", () => {
		it("starts as ONLINE_SYNCED", () => {
			expect(useGameStore.getState().syncStatus).toBe(SyncStatus.ONLINE_SYNCED);
		});

		it("setSyncStatus updates sync indicator", () => {
			useGameStore.getState().setSyncStatus(SyncStatus.OFFLINE_PENDING);
			expect(useGameStore.getState().syncStatus).toBe(SyncStatus.OFFLINE_PENDING);
		});
	});

	describe("tutorial actions", () => {
		it("startTutorial sets runPhase to tutorial", () => {
			useGameStore.getState().startTutorial({
				depth: "first",
				modelCount: 2,
				leadCount: 2,
				testCount: 2,
				enemyHp: 18,
			});
			const state = useGameStore.getState();
			expect(state.runPhase).toBe("tutorial");
			expect(state.tutorialPhase).toBe("model");
			expect(state.tutorialEnemyHp).toBe(18);
			expect(state.tutorialEnemyMaxHp).toBe(18);
			expect(state.inTutorialLead).toBe(false);
		});

		it("advanceTutorialPhase goes model→lead for non-confident", () => {
			useGameStore.getState().startTutorial({
				depth: "first",
				modelCount: 2,
				leadCount: 2,
				testCount: 2,
				enemyHp: 18,
			});
			useGameStore.getState().advanceTutorialPhase();
			expect(useGameStore.getState().tutorialPhase).toBe("lead");
			expect(useGameStore.getState().inTutorialLead).toBe(true);
		});

		it("advanceTutorialPhase skips lead for confident", () => {
			useGameStore.getState().startTutorial({
				depth: "confident",
				modelCount: 1,
				leadCount: 0,
				testCount: 1,
				enemyHp: 6,
			});
			useGameStore.getState().advanceTutorialPhase();
			expect(useGameStore.getState().tutorialPhase).toBe("test");
			expect(useGameStore.getState().inTutorialLead).toBe(false);
		});

		it("advanceTutorialPhase lead→test clears inTutorialLead", () => {
			useGameStore.getState().startTutorial({
				depth: "learning",
				modelCount: 1,
				leadCount: 2,
				testCount: 2,
				enemyHp: 15,
			});
			useGameStore.getState().advanceTutorialPhase(); // model→lead
			expect(useGameStore.getState().inTutorialLead).toBe(true);
			useGameStore.getState().advanceTutorialPhase(); // lead→test
			expect(useGameStore.getState().inTutorialLead).toBe(false);
			expect(useGameStore.getState().tutorialPhase).toBe("test");
		});

		it("completeTutorial transitions to map", () => {
			useGameStore.getState().startTutorial({
				depth: "first",
				modelCount: 2,
				leadCount: 2,
				testCount: 2,
				enemyHp: 18,
			});
			useGameStore.getState().completeTutorial();
			expect(useGameStore.getState().runPhase).toBe("map");
			expect(useGameStore.getState().tutorialPhase).toBe("complete");
			expect(useGameStore.getState().inTutorialLead).toBe(false);
		});

		it("applyTutorialDamage decrements tutorial HP", () => {
			useGameStore.getState().startTutorial({
				depth: "first",
				modelCount: 2,
				leadCount: 2,
				testCount: 2,
				enemyHp: 18,
			});
			useGameStore.getState().applyTutorialDamage(3);
			expect(useGameStore.getState().tutorialEnemyHp).toBe(15);
		});

		it("applyTutorialDamage does not go below 0", () => {
			useGameStore.getState().startTutorial({
				depth: "confident",
				modelCount: 1,
				leadCount: 0,
				testCount: 1,
				enemyHp: 6,
			});
			useGameStore.getState().applyTutorialDamage(10);
			expect(useGameStore.getState().tutorialEnemyHp).toBe(0);
		});
	});

	describe("reset", () => {
		it("resets all state to initial values", () => {
			useGameStore.getState().setAuth({
				userId: "u1",
				email: "a@b.c",
				displayName: "X",
				avatarIndex: 0,
				gradeLevel: 2,
				isNewUser: false,
			});
			useGameStore.getState().reset();

			const state = useGameStore.getState();
			expect(state.isAuthenticated).toBe(false);
			expect(state.userId).toBeNull();
			expect(state.starsEarned).toBe(0);
			expect(state.comparisonChallenge).toBeNull();
			expect(state.comparisonMatchHistory).toEqual([]);
		});
	});
});
