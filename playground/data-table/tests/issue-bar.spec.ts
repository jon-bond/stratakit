/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";

import type { Locator, Page } from "@playwright/test";

const button = (scope: Page | Locator, name: string | RegExp) =>
	scope.getByRole("button", { name, exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const tick = (page: Page, name: string) =>
	dialog(page).getByRole("checkbox", { name, exact: true });
const chip = (page: Page, name: string) =>
	page
		.getByRole("list", { name: "Filters that are on" })
		.first()
		.getByRole("button", { name, exact: true });
const search = (page: Page) =>
	page.getByRole("searchbox", { name: "Search ID or title" });
const count = (page: Page, text: string) =>
	expect(page.getByRole("status").first()).toHaveText(text);
const popoverCount = (page: Page, text: string) =>
	expect(dialog(page).getByRole("status")).toHaveText(text);

test.beforeEach(async ({ page }) => {
	await page.goto("/#/filters/bar");
	await count(page, "30 of 30 issues");
	// Text reflows when the font arrives, which moves what popovers hang from.
	await page.evaluate(() => document.fonts.ready);
});

test("the table has seven columns", async ({ page }) => {
	await expect(page.getByRole("columnheader")).toHaveText([
		/^ID/,
		/^Title/,
		/^Status/,
		/^Assigned to/,
		/^Open date/,
		/^Users affected/,
		/^High priority/,
	]);
	await expect(page.locator("tbody tr")).toHaveCount(30);
});

test("status is a visible list that changes the count as you tick", async ({
	page,
}) => {
	await button(page, "Filter").click();
	await tick(page, "Open").click();
	await popoverCount(page, "17 of 30 issues");
	await tick(page, "In review").click();
	await popoverCount(page, "21 of 30 issues");
	await page.keyboard.press("Escape");
	await count(page, "21 of 30 issues");
	await expect(chip(page, "Status: Open or In review")).toBeVisible();
	await expect(
		page.getByRole("columnheader", { name: /^Status \(filtered\)/ }),
	).toBeVisible();
	void search;
});
