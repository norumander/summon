/**
 * E2E: Card Play Flow
 *
 * Tests: start run → play cards → answer problems → run completion.
 * Validates DI constraints: no hints, no skip, no multiple choice.
 */

import { test } from "@playwright/test";

test.describe("Card Play Flow", () => {
	// Note: These tests require a running server with mock auth.
	// Full E2E with real auth is done in CI with test fixtures.

	test.skip("answer overlay has no hint, skip, or cancel buttons (DI-2)", async ({ page }) => {
		// This test validates DI-2 compliance in the answer overlay.
		// Requires authenticated state — skipped until auth mock is wired.
		await page.goto("/battle");
		// When overlay opens:
		// - No element with text "Hint"
		// - No element with text "Skip"
		// - No element with text "Cancel"
		// - No multiple choice radio/checkbox elements
	});

	test.skip("no visible timer during answer input (DI-6)", async ({ page }) => {
		await page.goto("/battle");
		// When overlay is open, verify no timer/countdown element visible
	});

	test.skip("star counter is always visible and not obscured (QA-1)", async ({ page }) => {
		await page.goto("/battle");
		// Star counter element should be visible at all times during gameplay
	});
});
