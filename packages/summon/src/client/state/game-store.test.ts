import { beforeEach, describe, expect, it } from "vitest";
import { CARD_COST, ENERGY_PER_TURN, RoomType, SyncStatus, Tier } from "../../shared/index.js";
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

	describe("combat", () => {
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
			expect(state.energy).toBe(ENERGY_PER_TURN);
			expect(state.turnNumber).toBe(1);
			expect(state.roomType).toBe(RoomType.ENCOUNTER);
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

		it("applyAnswerResult updates combat state", () => {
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
			expect(state.energy).toBe(ENERGY_PER_TURN - CARD_COST);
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

		it("endTurn resets energy and increments turn", () => {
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

			// Spend some energy
			useGameStore.getState().applyAnswerResult({
				isCorrect: true,
				wasFirstAttempt: true,
				damage: 3,
				starsAwarded: 1,
				enemyDefeated: false,
			});

			useGameStore.getState().endTurn();
			const state = useGameStore.getState();
			expect(state.energy).toBe(ENERGY_PER_TURN);
			expect(state.turnNumber).toBe(2);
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

		it("openAnswerOverlay sets problem and flag", () => {
			const problem = {
				problemId: "p1",
				problemText: "3 + 5 = ?",
				operationType: "ADD_BASIC" as const,
				tier: Tier.ADDITION_BASIC,
				operandA: 3,
				operandB: 5,
				answerPosition: "RESULT" as const,
				correctAnswer: 8,
			};

			useGameStore.getState().openAnswerOverlay(problem);
			const state = useGameStore.getState();
			expect(state.answerOverlayOpen).toBe(true);
			expect(state.currentProblem).toEqual(problem);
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

		it("setPendingEventCount tracks queue size", () => {
			useGameStore.getState().setPendingEventCount(5);
			expect(useGameStore.getState().pendingEventCount).toBe(5);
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
			expect(state.energy).toBe(ENERGY_PER_TURN);
			expect(state.starsEarned).toBe(0);
		});
	});
});
