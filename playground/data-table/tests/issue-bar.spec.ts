/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Locator, Page } from "@playwright/test";

const button = (scope: Page | Locator, name: string | RegExp) =>
	scope.getByRole("button", { name, exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const tick = (page: Page, name: string) =>
	dialog(page).getByRole("checkbox", { name, exact: true });
const radio = (page: Page, name: string) =>
	dialog(page).getByRole("radio", { name, exact: true });
const chip = (page: Page, name: string) =>
	page
		.getByRole("list", { name: "Filters that are on" })
		.first()
		.getByRole("button", { name, exact: true });
const search = (page: Page) =>
	page.getByRole("searchbox", { name: "Search ID or title" });
/** The search is a button until it is opened, and stays open while it has text. */
async function fillSearch(page: Page, text: string) {
	const opener = button(page, "Search ID or title");
	if (await opener.isVisible()) await opener.click();
	await search(page).fill(text);
}
const accountBox = (page: Page) =>
	dialog(page).getByRole("combobox", { name: "Account" });
const count = (page: Page, text: string) =>
	expect(page.getByRole("status").first()).toHaveText(text);
const popoverCount = (page: Page, text: string) =>
	// The account list has a status of its own, which is not the count.
	expect(dialog(page).getByText(/^\d+ of \d+ issues$/)).toHaveText(text);
const rowIds = (page: Page) => page.locator("tbody th").allTextContents();
/** Escape closes an open account list first, and the filter on a second press. */
const closeList = async (page: Page) => {
	const expanded = dialog(page).locator("[aria-expanded=true][role=combobox]");
	if (await expanded.count()) {
		await page.keyboard.press("Escape");
		await expect(expanded).toHaveCount(0);
	}
	await page.keyboard.press("Escape");
	await expect(dialog(page)).toHaveCount(0);
};

const all = "30 of 30 issues";
const jane = "Assigned to: Jane Doe (jane.doe)";
const otherJane = "Assigned to: Jane Doe (jdoe)";

/** Opens the Filter list and picks an account by searching and pressing Enter. */
/** Back to the status, date and priority, from the account search. */
async function showFilterByTab(page: Page) {
	const tab = dialog(page).getByRole("tab", { name: "Filter by" });
	if (await tab.count()) await tab.click();
}

/** The Filter button's dialog has the account search on a tab of its own. */
async function showAssigneeTab(page: Page) {
	const tab = dialog(page).getByRole("tab", { name: "Assigned to" });
	if (await tab.count()) await tab.click();
}

async function pickAccount(page: Page, text: string) {
	await showAssigneeTab(page);
	await accountBox(page).fill(text);
	await page.keyboard.press("Enter");
}

test.beforeEach(async ({ page }) => {
	await page.goto("/#/filters/bar");
	await count(page, all);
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
});

test.describe("the Jane Doe task", () => {
	test("status first, then the assignee", async ({ page }) => {
		await button(page, "Filter").click();
		await tick(page, "Open").click();
		await popoverCount(page, "17 of 30 issues");
		await pickAccount(page, "jane.doe");
		await popoverCount(page, "4 of 30 issues");
		await closeList(page);
		await count(page, "4 of 30 issues");
		expect(await rowIds(page)).toEqual(["I-101", "I-102", "I-103", "I-104"]);
		await expect(chip(page, "Status: Open")).toBeVisible();
		await expect(chip(page, jane)).toBeVisible();
	});

	test("the assignee first, then the status", async ({ page }) => {
		await button(page, "Filter").click();
		await pickAccount(page, "jane.doe");
		await popoverCount(page, "8 of 30 issues");
		await showFilterByTab(page);
		await tick(page, "Open").click();
		await popoverCount(page, "4 of 30 issues");
		await closeList(page);
		await count(page, "4 of 30 issues");
		expect(await rowIds(page)).toEqual(["I-101", "I-102", "I-103", "I-104"]);
	});

	test("picking an assignee works from the keyboard alone", async ({
		page,
	}) => {
		await button(page, "Filter status").focus();
		await page.keyboard.press("Tab"); // Filter assigned to
		await page.keyboard.press("Enter");
		await expect(accountBox(page)).toBeFocused();
		// The first letters typed are not lost.
		await page.keyboard.type("jane", { delay: 30 });
		await expect(accountBox(page)).toHaveValue("jane");
		await expect(dialog(page).getByRole("option")).toHaveCount(2);
		// The first option is highlighted, so one arrow reaches the second.
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await popoverCount(page, "4 of 30 issues");
		// Picking clears the box. The first Jane Doe is the only one left to find.
		await expect(accountBox(page)).toHaveValue("");
		await page.keyboard.type("jane", { delay: 30 });
		await expect(dialog(page).getByRole("option")).toHaveCount(1);
		await page.keyboard.press("Enter");
		await popoverCount(page, "12 of 30 issues");
		await closeList(page);
		await expect(
			chip(page, "Assigned to: Jane Doe (jdoe) or Jane Doe (jane.doe)"),
		).toBeVisible();
		await expect(button(page, "Filter assigned to")).toBeFocused();
	});

	test("the two Jane Does are told apart by login", async ({ page }) => {
		await button(page, "Filter assigned to").click();
		await accountBox(page).fill("Jane Doe");
		const options = dialog(page).getByRole("option");
		await expect(options).toHaveCount(2);
		await expect(options.nth(0)).toContainText("jane.doe");
		await expect(options.nth(1)).toContainText("jdoe");

		await accountBox(page).fill("jdoe");
		await expect(options).toHaveCount(1);
		await options.first().click();
		await popoverCount(page, "4 of 30 issues");
		await closeList(page);
		await expect(chip(page, otherJane)).toBeVisible();
		await expect(
			page.getByRole("cell", { name: /jdoe/ }).first(),
		).toBeVisible();
		await expect(page.getByRole("cell", { name: /jane\.doe/ })).toHaveCount(0);

		await button(page, "Filter status").click();
		await tick(page, "Open").click();
		await closeList(page);
		await count(page, "3 of 30 issues");
		expect(await rowIds(page)).toEqual(["I-109", "I-110", "I-111"]);
	});

	test("an account can be found by login or by name", async ({ page }) => {
		await button(page, "Filter assigned to").click();
		await accountBox(page).fill("jdoe");
		await expect(dialog(page).getByRole("option")).toHaveCount(1);
		await accountBox(page).fill("Jane D");
		await expect(dialog(page).getByRole("option")).toHaveCount(2);
		// More than a thousand accounts, so a bare letter lists many.
		await accountBox(page).fill("a");
		expect(await dialog(page).getByRole("option").count()).toBeGreaterThan(100);
	});

	test("searching accounts leaves the issue search alone", async ({ page }) => {
		await fillSearch(page, "export");
		await count(page, "2 of 30 issues");
		await button(page, "Filter assigned to").click();
		await accountBox(page).fill("jane");
		await expect(dialog(page).getByRole("option")).toHaveCount(2);
		await expect(search(page)).toHaveValue("export");
		await closeList(page);
		await expect(search(page)).toHaveValue("export");
		await count(page, "2 of 30 issues");
		// And the issue search never looks at logins.
		await fillSearch(page, "jane.doe");
		await count(page, "0 of 30 issues");
	});
});

test("the header, the bar and the chip edit one filter", async ({ page }) => {
	await button(page, "Filter status").click();
	await tick(page, "Open").click();
	await tick(page, "In review").click();
	await page.keyboard.press("Escape");
	await expect(button(page, "Filter status")).toBeFocused();
	await expect(button(page, "Filter (1)")).toBeVisible();

	await button(page, "Filter (1)").click();
	await expect(tick(page, "Open")).toBeChecked();
	await expect(tick(page, "In review")).toBeChecked();
	await tick(page, "In review").click();
	await page.keyboard.press("Escape");

	await chip(page, "Status: Open").click();
	await expect(tick(page, "Open")).toBeChecked();
	await expect(tick(page, "In review")).not.toBeChecked();
	await tick(page, "Closed").click();
	await page.keyboard.press("Escape");
	await expect(chip(page, "Status: Open or Closed")).toBeVisible();
	await count(page, "23 of 30 issues");
});

test("each condition can be removed on its own", async ({ page }) => {
	await button(page, "Filter").click();
	await tick(page, "Open").click();
	await pickAccount(page, "jane.doe");
	await showFilterByTab(page);
	await radio(page, "Last 30 days").click();
	await radio(page, "Yes").click();
	await closeList(page);
	await count(page, "1 of 30 issues");
	await expect(button(page, "Filter (4)")).toBeVisible();
	await expect(chip(page, "Open date: Last 30 days")).toBeVisible();
	await expect(chip(page, "High priority: Yes")).toBeVisible();

	await chip(page, "Remove High priority: Yes").click();
	await count(page, "2 of 30 issues");
	await chip(page, "Remove Open date: Last 30 days").click();
	await count(page, "4 of 30 issues");
	await chip(page, `Remove ${jane}`).click();
	await count(page, "17 of 30 issues");
	await chip(page, "Remove Status: Open").click();
	await count(page, all);
	await expect(button(page, "Filter")).toBeFocused();
	await expect(
		page.getByRole("list", { name: "Filters that are on" }),
	).toHaveCount(0);
});

test("Clear filters empties the chips and keeps the search", async ({
	page,
}) => {
	await fillSearch(page, "export");
	await button(page, "Filter").click();
	await tick(page, "Open").click();
	await pickAccount(page, "jdoe");
	await closeList(page);
	await count(page, "1 of 30 issues");
	await button(page.getByRole("main"), "Clear filters").click();
	await count(page, "2 of 30 issues");
	await expect(search(page)).toHaveValue("export");
	await expect(button(page, "Filter")).toBeFocused();
});

test("empty results keep the headers and offer a way back", async ({
	page,
}) => {
	await button(page, "Filter").click();
	await tick(page, "Rejected").click();
	await pickAccount(page, "jane.doe");
	await showFilterByTab(page);
	await radio(page, "Last 7 days").click();
	await closeList(page);
	await count(page, "0 of 30 issues");
	await expect(page.getByRole("columnheader")).toHaveCount(7);
	await expect(page.getByText("No issues match these filters.")).toBeVisible();
	await button(page, "Clear filters").last().click();
	await count(page, all);

	await fillSearch(page, "zzz");
	await count(page, "0 of 30 issues");
	await expect(page.getByText("No issues match this search.")).toBeVisible();
	await button(page, "Clear search").last().click();
	await count(page, all);
});

test.describe("date and priority", () => {
	test("presets combine with status and assignee", async ({ page }) => {
		await button(page, "Filter").click();
		await tick(page, "Open").click();
		await pickAccount(page, "jane.doe");
		await showFilterByTab(page);
		await radio(page, "Last 30 days").click();
		await popoverCount(page, "2 of 30 issues");
		await radio(page, "Yes").click();
		await popoverCount(page, "1 of 30 issues");
		await radio(page, "Any").click();
		await popoverCount(page, "2 of 30 issues");
		await closeList(page);
		expect(await rowIds(page)).toEqual(["I-101", "I-102"]);
		await expect(button(page, "Filter (3)")).toBeVisible();
	});

	test("a custom range uses native date inputs", async ({ page }) => {
		await button(page, "Filter open date").click();
		await radio(page, "Custom range").click();
		const from = dialog(page).getByLabel("From");
		const to = dialog(page).getByLabel("To", { exact: true });
		await expect(from).toHaveAttribute("type", "date");
		await expect(to).toHaveAttribute("type", "date");
		// Nothing is filtered until a date is given.
		await count(page, all);
		await from.fill("2026-11-01");
		await popoverCount(page, "17 of 30 issues");
		await to.fill("2026-11-30");
		await popoverCount(page, "4 of 30 issues");
		await closeList(page);
		await expect(
			chip(page, "Open date: 1 Nov 2026 to 30 Nov 2026"),
		).toBeVisible();

		// The chip opens the same range.
		await chip(page, "Open date: 1 Nov 2026 to 30 Nov 2026").click();
		await expect(radio(page, "Custom range")).toBeChecked();
		await expect(dialog(page).getByLabel("From")).toHaveValue("2026-11-01");
		await radio(page, "Any time").click();
		await closeList(page);
		await count(page, all);
	});

	test("a preset can be turned into a range", async ({ page }) => {
		await button(page, "Filter open date").click();
		await radio(page, "Last 7 days").click();
		await radio(page, "Custom range").click();
		await expect(dialog(page).getByLabel("From")).toHaveValue("2026-12-10");
		await expect(dialog(page).getByLabel("To", { exact: true })).toHaveValue(
			"2026-12-17",
		);
		await closeList(page);
		await expect(
			chip(page, "Open date: 10 Dec 2026 to 17 Dec 2026"),
		).toBeVisible();
	});

	test("priority is Any, Yes or No", async ({ page }) => {
		await button(page, "Filter high priority").click();
		await expect(radio(page, "Any")).toBeChecked();
		await radio(page, "Yes").click();
		await popoverCount(page, "9 of 30 issues");
		await radio(page, "No").click();
		await popoverCount(page, "21 of 30 issues");
		await radio(page, "Any").click();
		await popoverCount(page, all);
		await closeList(page);
		await expect(
			page.getByRole("list", { name: "Filters that are on" }),
		).toHaveCount(0);
	});
});

test("a hidden column keeps its filter and chip", async ({ page }) => {
	await button(page, "Filter").click();
	await pickAccount(page, "jane.doe");
	await closeList(page);
	await count(page, "8 of 30 issues");
	await page
		.getByRole("checkbox", { name: "Hide the Assigned to column" })
		.click();
	await expect(page.getByRole("columnheader")).toHaveCount(6);
	await count(page, "8 of 30 issues");
	await expect(chip(page, jane)).toBeVisible();
	await chip(page, `Remove ${jane}`).click();
	await count(page, all);
	await expect(page.getByRole("columnheader")).toHaveCount(6);
});

test("IDs match from the start", async ({ page }) => {
	await fillSearch(page, "i-10");
	await count(page, "9 of 30 issues");
	await fillSearch(page, "i-101");
	await count(page, "1 of 30 issues");
	await fillSearch(page, "101");
	await count(page, "0 of 30 issues");
	await button(page.getByRole("main"), "Clear search").last().click();
	await count(page, all);
});

test("the Find shortcut goes to the search, then to the browser", async ({
	page,
}) => {
	const press = () =>
		page.evaluate(() => {
			const mac = /mac/i.test(navigator.platform);
			// False when the page has taken the key from the browser.
			return (document.activeElement ?? document.body).dispatchEvent(
				new KeyboardEvent("keydown", {
					key: "f",
					metaKey: mac,
					ctrlKey: !mac,
					bubbles: true,
					cancelable: true,
				}),
			);
		});
	expect(await press()).toBe(false);
	await expect(search(page)).toBeFocused();
	expect(await press()).toBe(true);

	await button(page, "Filter").click();
	await expect(dialog(page)).toBeVisible();
	expect(await press()).toBe(true);

	await page.goto("/#/filters");
	// Reloads, because the page no longer matches what React drew.
	await page.reload();
	await expect(page.getByRole("heading", { level: 1 })).toHaveText(
		"Filters: what we found",
	);
	expect(await press()).toBe(true);
});

test("popovers carry their own copy of the count", async ({ page }) => {
	await button(page, "Filter assigned to").click();
	await popoverCount(page, all);
	await pickAccount(page, "jane.doe");
	await popoverCount(page, "8 of 30 issues");
});

for (const mode of ["light", "dark", "forced"] as const) {
	test(`open lists and empty results pass axe: ${mode}`, async ({ page }) => {
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		await page.goto("/#/filters/bar");
		const check = async (name: string) => {
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect
				.soft(
					violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`),
					name,
				)
				.toEqual([]);
		};

		await check("page");
		await button(page, "Filter").click();
		await tick(page, "Open").click();
		await pickAccount(page, "jane");
		await page.waitForTimeout(400); // Lets the popover finish fading in.
		await check("popover with the account list open");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");

		await button(page, "Filter open date").click();
		await radio(page, "Custom range").click();
		await page.waitForTimeout(400);
		await check("date range");
		await page.keyboard.press("Escape");

		await chip(page, "Status: Open").click();
		await page.waitForTimeout(400);
		await check("chip");
		await page.keyboard.press("Escape");

		await expect(dialog(page)).toHaveCount(0);
		await page.waitForTimeout(400); // Lets the popover finish fading out.
		await fillSearch(page, "nothing");
		await page.waitForTimeout(400); // Lets the search finish growing.
		await check("empty");
	});
}

test("the page fits 320px", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.goto("/#/filters/bar");
	await count(page, all);
	await button(page, "Filter").click();
	await tick(page, "Open").click();
	await pickAccount(page, "jane.doe");
	await closeList(page);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - window.innerWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});
