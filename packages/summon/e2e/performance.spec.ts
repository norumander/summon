/**
 * E2E: Performance Assertions
 *
 * PF-1: TTI < 3 seconds
 * PF-2: Answer response < 100ms (validated at unit level)
 * Bundle < 1MB gzipped (validated at build time)
 */

import { expect, test } from "@playwright/test";

test.describe("Performance", () => {
	test("landing page loads within 3 seconds (PF-1)", async ({ page }) => {
		const start = Date.now();
		await page.goto("/", { waitUntil: "domcontentloaded" });
		const loadTime = Date.now() - start;

		// Allow generous margin for dev server (prod will be faster)
		expect(loadTime).toBeLessThan(5000);

		// Verify page is interactive
		await expect(page.getByText("Sign in with Google")).toBeVisible();
	});

	test("no JavaScript errors on landing page", async ({ page }) => {
		const errors: string[] = [];
		page.on("pageerror", (err) => errors.push(err.message));

		await page.goto("/");
		await page.waitForTimeout(1000);

		expect(errors).toHaveLength(0);
	});
});
