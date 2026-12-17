/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Locator, Page } from "@playwright/test";

const questions = [
	"1. Where can people start filtering?",
	"2. How do people choose a status?",
	"3. How do people find an assignee?",
	"4. When do changes take effect?",
	"5. How are the filters that are on shown?",
	"6. How are values combined?",
	"7. How do people choose dates?",
	"8. How do people filter by high priority?",
	"9. What happens when nothing matches?",
	"10. What happens when a filtered column is hidden?",
];

/** One example, by its option title. Titles are unique on the page. */
const example = (page: Page, title: RegExp) =>
	page.getByRole("group", { name: title });
const dialog = (page: Page) => page.getByRole("dialog");
const count = (scope: Locator, text: string) =>
	expect(scope.getByRole("status").first()).toHaveText(text);
const rowIds = (scope: Locator) => scope.locator("tbody th").allTextContents();
const janeOpen = ["I-101", "I-102", "I-103", "I-104"];

test.beforeEach(async ({ page }) => {
	await page.goto("/#/filters/choices");
	await expect(
		page.getByRole("heading", { level: 1, name: "Filter choices" }),
	).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
});

test("all ten questions are there, and A is the current choice", async ({
	page,
}) => {
	await expect(page.getByRole("heading", { level: 2 })).toHaveText(questions);
	for (const question of questions) {
		const section = page
			.locator("section")
			.filter({ has: page.getByRole("heading", { name: question }) });
		const titles = await section.getByRole("heading", { level: 3 }).all();
		await expect(titles[0]).toHaveText(/^A\. /);
		await expect(titles[1]).toHaveText(/^B\. /);
		await expect(section.getByText("Current choice")).toHaveCount(1);
		await expect(
			titles[0].locator("xpath=..").getByText("Current choice"),
		).toHaveCount(1);
	}
});

test("the page has no axe violations", async ({ page }) => {
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations).toEqual([]);
});

test("the page fits 320px", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	const overflow = await page.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

/** In the open Filter popover: searches for an account, then presses Enter. */
async function pickAccount(page: Page, text: string) {
	await dialog(page).getByRole("combobox", { name: "Account" }).fill(text);
	await page.keyboard.press("Enter");
}

test.describe("2. How people choose a status", () => {
	test("A: ticking Open in a visible list", async ({ page }) => {
		const ex = example(page, /^A\. A visible checklist/);
		await ex.getByRole("button", { name: "Filter", exact: true }).click();
		await expect(dialog(page).getByRole("checkbox")).toHaveCount(4);
		await dialog(page).getByRole("checkbox", { name: "Open" }).click();
		await pickAccount(page, "jane.doe");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});

	test("B: choosing Open in a dropdown, by keyboard", async ({ page }) => {
		const ex = example(page, /^B\. A dropdown/);
		await ex.getByRole("button", { name: "Filter", exact: true }).focus();
		await page.keyboard.press("Enter");
		await expect(dialog(page).getByRole("checkbox")).toHaveCount(0);
		const status = dialog(page).getByRole("combobox", { name: "Status" });
		await status.focus();
		await page.keyboard.press("Enter");
		await page.getByRole("option", { name: "Open", exact: true }).click();
		await page.keyboard.press("Escape"); // closes the menu only
		await expect(dialog(page)).toBeVisible();
		await pickAccount(page, "jane.doe");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});
});

test.describe("3. How people find an assignee", () => {
	test("A: searching and pressing Enter in the autocomplete", async ({
		page,
	}) => {
		const ex = example(page, /^A\. Searchable autocomplete/);
		await ex.getByRole("button", { name: "Filter", exact: true }).click();
		await dialog(page).getByRole("checkbox", { name: "Open" }).click();
		await pickAccount(page, "jane.doe");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});

	test("B: ticking Jane Doe in a list with search, by keyboard", async ({
		page,
	}) => {
		const ex = example(page, /^B\. A scrollable checklist with search/);
		await ex.getByRole("button", { name: "Filter", exact: true }).focus();
		await page.keyboard.press("Enter");
		await dialog(page).getByRole("checkbox", { name: "Open" }).focus();
		await page.keyboard.press("Space");
		const list = dialog(page).getByRole("group", { name: "Assigned to" });
		// The whole list is there, and each name has its login.
		await expect(list.getByRole("checkbox").nth(1000)).toBeAttached();
		await list.getByRole("searchbox", { name: "Search accounts" }).focus();
		await page.keyboard.type("jane.doe", { delay: 30 });
		await expect(list.getByRole("checkbox")).toHaveCount(1);
		await page.keyboard.press("Tab");
		await page.keyboard.press("Space");
		await expect(
			list.getByRole("checkbox", { name: "Jane Doe (jane.doe)" }),
		).toBeChecked();
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});
});

test.describe("1. Where people start filtering", () => {
	const a = /^A\. Filter bar and column headers/;
	const b = /^B\. Filter bar only/;

	test("A has a filter button on each filterable header, B has none", async ({
		page,
	}) => {
		await expect(
			example(page, a).getByRole("button", { name: "Filter status" }),
		).toBeVisible();
		await expect(
			example(page, b).getByRole("button", { name: "Filter status" }),
		).toHaveCount(0);
	});

	test("A: the Jane Doe task from a column header", async ({ page }) => {
		const ex = example(page, a);
		await ex.getByRole("button", { name: "Filter status" }).click();
		await dialog(page).getByRole("checkbox", { name: "Open" }).click();
		await page.keyboard.press("Escape");
		await ex.getByRole("button", { name: "Filter assigned to" }).click();
		await dialog(page)
			.getByRole("combobox", { name: "Account" })
			.fill("jane.doe");
		await page.keyboard.press("Enter");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});

	test("B: the Jane Doe task from the bar, by keyboard", async ({ page }) => {
		const ex = example(page, b);
		await ex.getByRole("button", { name: "Filter", exact: true }).focus();
		await page.keyboard.press("Enter");
		await dialog(page).getByRole("checkbox", { name: "Open" }).focus();
		await page.keyboard.press("Space");
		await dialog(page).getByRole("combobox", { name: "Account" }).focus();
		await page.keyboard.type("jane.doe", { delay: 30 });
		await page.keyboard.press("Enter");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});
});
