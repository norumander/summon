/**
 * E2E: Authentication Flow
 *
 * Tests: landing page → sign in → onboarding (new user) → home (returning).
 * Validates no game content visible without auth.
 */

import { expect, test } from "@playwright/test";

test.describe("Authentication", () => {
	test("landing page shows sign-in button and no game content", async ({ page }) => {
		await page.goto("/");
		await expect(page.getByText("Sign in with Google")).toBeVisible();
		await expect(page.getByText("Summon")).toBeVisible();
		// No game content visible
		await expect(page.getByText("Play")).not.toBeVisible();
	});

	test("unauthenticated user is redirected from /home to /", async ({ page }) => {
		await page.goto("/home");
		await page.waitForURL("/");
		await expect(page.getByText("Sign in with Google")).toBeVisible();
	});

	test("unauthenticated user is redirected from /battle to /", async ({ page }) => {
		await page.goto("/battle");
		await page.waitForURL("/");
	});
});
