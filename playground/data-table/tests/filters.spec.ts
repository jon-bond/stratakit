/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";

// The Filter bar and Layouts pages are on issues: see issue-bar.spec.ts and
// issue-layouts.spec.ts. The clash results are tested through Search.

test("discovery says when to list every option and when to search", async ({
	page,
}) => {
	await page.goto("/#/filters");
	await expect(
		page.getByRole("heading", {
			name: "Show every option, or offer a picker",
		}),
	).toBeVisible();
	await expect(page.getByText("1,000+ accounts")).toBeVisible();
	await expect(page.getByText("Any, Yes or No")).toBeVisible();
	await expect(
		// The Filters nav has a link of the same name.
		page.getByRole("main").getByRole("link", { name: "Choices", exact: true }),
	).toHaveAttribute("href", "#/filters/choices");
	await expect(page.getByText("North span")).toHaveCount(0);
});
