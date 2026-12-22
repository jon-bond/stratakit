/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Page } from "@playwright/test";

const rows = (page: Page) => page.getByRole("rowheader");
const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });

test("launches the full-page workspace from Contextual search", async ({
	page,
}) => {
	await page.goto("/#/contextual-search");
	await page.getByRole("link", { name: "full-page issue tracker" }).click();
	await expect(
		page.getByRole("navigation", { name: "Prototypes" }),
	).toHaveCount(0);
	await expect(rows(page)).toHaveText([
		"I-106",
		"I-127",
		"I-112",
		"I-124",
		"I-105",
		"I-117",
	]);
	await expect(page.getByText("31 users")).toBeVisible();
	await expect(page.getByRole("complementary")).toBeVisible();
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations).toEqual([]);
});

test("one condition for both accounts, retained when hiding and restoring columns", async ({
	page,
}) => {
	await page.goto("/#/collections");
	const accounts = page
		.getByRole("group", { name: "Assigned to" })
		.getByRole("checkbox");
	await expect(accounts).toHaveCount(2);
	await accounts.first().check();
	await expect(rows(page)).toHaveText(["I-106", "I-105"]);
	await button(page, "Open date").click();
	await expect(rows(page)).toHaveText(["I-105", "I-106"]);
	await button(page, "Assigned to column actions").click();
	await page.getByRole("menuitem", { name: /Hide column/ }).click();
	await expect(
		page.getByRole("columnheader", { name: /Assigned to/ }),
	).toHaveCount(0);
	await expect(rows(page)).toHaveText(["I-105", "I-106"]);
	await button(page, "Show Assigned to").click();
	await accounts.last().check();
	await expect(rows(page)).toHaveCount(3);
	await expect(button(page, "Filters 2")).toBeVisible();
	await button(page, "Cards").click();
	await expect(page.getByRole("article")).toHaveCount(3);
	await button(page, "List").click();
	await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(3);
	await button(page, "Table").click();
	await page.getByLabel("Search accounts").fill("Olga");
	await expect(rows(page)).toHaveCount(3);
	await page.getByLabel("Search issues").fill("deck");
	await expect(page.getByText("No matching issues")).toBeVisible();
	await button(page, "Clear filters").click();
	await expect(rows(page)).toHaveText(["I-113", "I-124"]);
});

test("saved views restore search, filters, order and columns", async ({
	page,
}) => {
	await page.goto("/#/collections");
	await page.getByLabel("Search issues").fill("deck");
	await button(page, "Open date").click({ modifiers: ["Shift"] });
	await button(page, "Status column actions").click();
	await page.getByRole("menuitem", { name: /Hide column/ }).click();
	await button(page, "Save as view").click();
	await page.getByLabel("View name").fill("Deck work");
	await button(page, "Save view").click();
	await page.reload();
	await button(page, "Saved views").click();
	await button(page, "Deck work").click();
	await expect(rows(page)).toHaveText(["I-124"]);
	await expect(button(page, "Show Status")).toBeVisible();
	await expect(page.getByLabel("Search issues")).toHaveValue("deck");
	await button(page, "Users affected +1").click();
	await expect(page.getByText("Order the matches")).toBeVisible();
	await button(page, "Close").click();
	await button(page, "Clear filters").click();
	await button(page, "Saved views").click();
	await button(page, "Reset").click();
	await expect(rows(page)).toHaveText(["I-124"]);
});

test("project search keeps the local query and quick filters", async ({
	page,
}) => {
	await page.goto("/#/collections");
	await button(page, "Add filter").click();
	await page.getByRole("checkbox", { name: "Open only" }).check();
	await page.getByLabel("Search issues").fill("deck");
	await expect(rows(page)).toHaveText(["I-113"]);
	await page.getByLabel("Search target").selectOption("Project");
	await page.getByLabel("Search project").fill("pier");
	await expect(
		page.getByText("Pier schedule imports twice", { exact: false }).first(),
	).toBeVisible();
	await button(page, "Back to table").click();
	await expect(rows(page)).toHaveText(["I-113"]);
	await expect(page.getByLabel("Search issues")).toHaveValue("deck");
});

test("narrow viewport keeps the table scrollable and filters dismissible", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.goto("/#/collections");
	await button(page, "Filters 1").click();
	await expect(page.getByRole("complementary")).toBeVisible();
	await button(page, "Close filters").click();
	await expect(page.getByRole("complementary")).toBeHidden();
	await expect(rows(page)).toHaveCount(6);
	expect(
		await page
			.getByRole("main")
			.evaluate((el) => el.scrollWidth - el.clientWidth),
	).toBe(0);
});

test("date, priority and the sort controls stay in sync with the table", async ({
	page,
}) => {
	await page.goto("/#/collections");
	await button(page, "Clear filters").click();
	const panel = page.getByRole("complementary");
	await panel.getByRole("button", { name: /Open date/ }).click();
	await button(page, "7 days").click();
	await expect(
		page.getByText("Open date: Last 7 days", { exact: true }),
	).toBeVisible();
	await panel.getByRole("button", { name: /High priority/ }).click();
	await panel.getByRole("radio", { name: "Yes" }).check();
	await expect(rows(page)).toHaveText([
		"I-114",
		"I-123",
		"I-107",
		"I-118",
		"I-109",
		"I-101",
	]);
	await page
		.getByRole("button", { name: "Users affected", exact: true })
		.first()
		.click();
	await page.getByRole("combobox", { name: "Direction", exact: true }).click();
	await page.getByRole("option", { name: "Ascending" }).click();
	await button(page, "Close").click();
	await expect(rows(page).first()).toHaveText("I-101");
});

test("blocked site storage leaves controls usable and reports failed saves", async ({
	page,
}) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, "localStorage", {
			get() {
				throw new DOMException("Blocked", "SecurityError");
			},
		});
	});
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/#/table");
	await button(page, "Switch to light theme").click();
	await expect(page.locator("html")).toHaveAttribute(
		"data-color-scheme",
		"light",
	);
	await page.goto("/#/collections");
	await button(page, "Collapse navigation").click();
	await expect(button(page, "Expand navigation")).toBeVisible();
	await button(page, "Save as view").click();
	await page.getByLabel("View name").fill("Deck work");
	await button(page, "Save view").click();
	await expect(page.getByRole("alert")).toContainText("Couldn’t save");
	await expect(page.getByLabel("View name")).toHaveValue("Deck work");
});

test("unreadable saved views fall back to the default view", async ({
	page,
}) => {
	await page.goto("/#/collections");
	for (const stored of ["invalid", "[]", "[{}]"]) {
		await page.evaluate(
			(value) => localStorage.setItem("riverside-views-v1", value),
			stored,
		);
		await page.reload();
		await button(page, "Saved views").click();
		await expect(button(page, "Closed by impact")).toBeVisible();
	}
});

test("the project navigation collapses to icons and remembers it", async ({
	page,
}) => {
	await page.goto("/#/collections");
	const nav = page.getByRole("navigation", { name: "Project" });
	await expect(nav).toHaveCSS("width", "240px");
	await button(page, "Collapse navigation").click();
	await expect(nav).toHaveCSS("width", "56px");
	await expect(
		nav.getByRole("link", { name: "Issue tracker" }),
	).toHaveAttribute("title", "Issue tracker");
	await page.reload();
	await expect(button(page, "Expand navigation")).toHaveAttribute(
		"aria-expanded",
		"false",
	);
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations).toEqual([]);
	await button(page, "Expand navigation").click();
	await expect(nav).toHaveCSS("width", "240px");
});

test("locations scope the results independently of issue filters", async ({
	page,
}) => {
	await page.goto("/#/collections");
	const panel = page.getByRole("navigation", { name: "Locations" });
	const north = panel.getByRole("button", { name: /^North span \/ Deck/ });
	await button(page, "Show locations").click();
	await expect(north).toContainText("1");
	await button(page, "Collapse North span").click();
	await expect(north).toBeHidden();
	await button(page, "Expand North span").click();
	await north.click();
	await expect(north).toHaveAttribute("aria-current", "location");
	await expect(rows(page)).toHaveText(["I-124"]);
	await expect(page.getByText("1 of 5", { exact: true })).toBeVisible();
	await button(page, "Collapse locations").click();
	await expect(rows(page)).toHaveText(["I-124"]);
	await button(page, "All locations").click();
	await expect(rows(page)).toHaveCount(6);
	await button(page, "Show locations").click();
	await north.click();
	await button(page, "Clear filters").click();
	await expect(rows(page)).toHaveCount(5);
	await expect(north).toContainText("5");
	await panel.getByRole("button", { name: /^Riverside bridge/ }).click();
	await expect(rows(page)).toHaveCount(30);
});

test("finding a deck highlights both locations without replacing the issue search", async ({
	page,
}) => {
	await page.goto("/#/collections");
	await page.getByLabel("Search issues").fill("deck");
	await button(page, "Show locations").click();
	await button(page, "Collapse South span").click();
	const target = page.getByLabel("Search target");
	await expect(target).toHaveValue("Locations");
	const find = page.getByLabel("Find a location");
	await find.fill("deck");
	await expect(page.getByText("1 of 2", { exact: true })).toBeVisible();
	await expect(rows(page)).toHaveText(["I-124"]);
	await find.press("ArrowDown");
	const south = page.getByRole("button", { name: /^South span \/ Deck/ });
	await expect(south).toBeVisible();
	await find.press("Enter");
	await expect(south).toHaveAttribute("aria-current", "location");
	await expect(page.getByText("No matching issues")).toBeVisible();
	await button(page, "Clear location search").click();
	await expect(south).toHaveAttribute("aria-current", "location");
	await target.selectOption("Issues");
	await expect(page.getByLabel("Search issues")).toHaveValue("deck");
	await button(page, "Clear search").click();
	await expect(rows(page)).toHaveText(["I-112", "I-117"]);
});

test("locations can be opened and dismissed on a phone", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.goto("/#/collections");
	await button(page, "Show locations").click();
	await page.getByLabel("Find a location").fill("deck");
	await page.getByRole("button", { name: /^North span \/ Deck/ }).click();
	await expect(
		page.getByRole("navigation", { name: "Locations" }),
	).toBeHidden();
	await expect(rows(page)).toHaveText(["I-124"]);
	await button(page, "All locations").click();
	await expect(rows(page)).toHaveCount(6);
	expect(
		await page
			.getByRole("main")
			.evaluate((el) => el.scrollWidth - el.clientWidth),
	).toBe(0);
});

test("the Issues workspace owns the Locations drawer and search follows the active pane", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1728, height: 901 });
	await page.goto("/#/collections");
	const nav = page.getByRole("navigation", { name: "Project" });
	await expect(nav.getByText("Locations")).toHaveCount(0);
	const toggle = page
		.getByRole("region", { name: /^Issues/ })
		.getByRole("button", { name: "Show locations" });
	const panel = page.getByRole("navigation", { name: "Locations" });
	const target = page.getByLabel("Search target");
	await expect(
		nav.getByRole("link", { name: "Issue tracker" }),
	).toHaveAttribute("aria-current", "page");
	await expect(toggle).toBeHidden();
	await expect(panel).toBeVisible();
	const filters = button(page, "Filters 1");
	const accent = await nav
		.getByRole("link", { name: "Issue tracker" })
		.evaluate((el) => getComputedStyle(el).color);
	await expect(filters.locator("svg").first()).toHaveCSS("color", accent);
	await page.getByLabel("Search issues").fill("deck");
	await panel.getByRole("button", { name: /^North span \/ Deck/ }).focus();
	await expect(target).toHaveValue("Locations");
	await page.getByLabel("Find a location").fill("north");
	await rows(page).first().click();
	await expect(page.getByLabel("Search issues")).toHaveValue("deck");
	await panel.getByRole("heading").click();
	await expect(page.getByLabel("Find a location")).toHaveValue("north");
	await button(page, "Collapse locations").click();
	await expect(panel).toBeHidden();
	await expect(target).toHaveValue("Issues");
	await button(page, "Collapse navigation").click();
	await toggle.click();
	await expect(panel).toBeVisible();
	await expect(toggle).toBeHidden();
	await expect(page.getByLabel("Find a location")).toBeFocused();
	await expect(page.getByLabel("Find a location")).toHaveValue("north");
	await button(page, "Collapse locations").click();
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute("aria-expanded", "false");
	await button(page, "Clear filters").click();
	await expect(button(page, "Filters").locator("svg").first()).toHaveCSS(
		"color",
		accent,
	);
});

test("Escape leaves the side panel that isn't in use alone", async ({
	page,
}) => {
	const locations = page.getByRole("navigation", { name: "Locations" });
	const filters = page.getByRole("complementary", { name: "Filters" });

	// Locations above the table, beside nothing.
	await page.setViewportSize({ width: 1100, height: 800 });
	await page.goto("/#/collections");
	await button(page, "Show locations").click();
	await filters.getByRole("checkbox").first().focus();
	await page.keyboard.press("Escape");
	await expect(filters).toBeHidden();
	await expect(locations).toBeVisible();
	await expect(button(page, "Filters 1")).toBeFocused();
	await page.getByLabel("Search target").selectOption("Locations");
	await page.keyboard.press("Escape");
	await expect(locations).toBeHidden();
	await expect(button(page, "Show locations")).toBeFocused();

	// Both beside the table.
	await page.setViewportSize({ width: 1728, height: 901 });
	await page.reload();
	await page.getByLabel("Search target").selectOption("Locations");
	const find = page.getByLabel("Find a location");
	await find.fill("deck");
	await find.press("Escape");
	await expect(find).toHaveValue("");
	await find.press("Escape");
	await expect(find).toBeFocused();
	await expect(filters).toBeVisible();
	await expect(locations).toBeVisible();
});

test("the matched location is read out by its full path", async ({ page }) => {
	await page.goto("/#/collections");
	await page.getByLabel("Search target").selectOption("Locations");
	// Beside the table's own status, and there before it has anything to say.
	const status = page.getByRole("status").filter({ hasNotText: "issues" });
	await expect(status).toHaveText("");
	const find = page.getByLabel("Find a location");
	await find.fill("deck");
	await expect(status).toHaveText("North span / Deck, 1 of 2");
	await find.press("ArrowDown");
	await expect(status).toHaveText("South span / Deck, 2 of 2");
	await find.fill("harbour");
	await expect(status).toHaveText("No matching locations");
});

for (const width of [1536, 1688]) {
	test(`every column fits when the page opens at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 864 });
		await page.goto("/#/collections");
		await expect(rows(page)).toHaveCount(6);
		await expect(
			page.getByRole("navigation", { name: "Locations" }),
		).toBeVisible({ visible: width === 1688 });
		expect(
			await page
				.getByRole("region", { name: "Issue results" })
				.evaluate((el) => el.scrollWidth - el.clientWidth),
		).toBe(0);
	});
}

test("the grid shows a read-only badge for every issue status", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1728, height: 2300 });
	await page.goto("/#/collections");
	await button(page, "Clear filters").click();
	const grid = page.getByRole("table", { name: "Issues" });

	const colors = new Set<string>();
	for (const name of ["Open", "In review", "Closed", "Rejected"]) {
		const cell = grid.getByRole("cell", { name, exact: true }).first();
		const badge = cell.getByText(name, { exact: true });
		await expect(badge).toBeVisible();
		await expect(cell.locator("svg, button")).toHaveCount(0);
		colors.add(await badge.evaluate((el) => getComputedStyle(el).color));
	}
	expect(colors.size).toBe(4);
	const { violations } = await new AxeBuilder({ page })
		.include("table")
		.analyze();
	expect(violations).toEqual([]);
});

test("the sticky Status header covers badges scrolling beneath it", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1728, height: 780 });
	await page.goto("/#/collections");
	await button(page, "Clear filters").click();
	const grid = page.getByRole("region", { name: "Issue results" });
	const header = grid.getByRole("columnheader", { name: /^Status/ });
	const badge = grid
		.getByRole("cell", { name: "Open", exact: true })
		.first()
		.getByText("Open");
	const center = (element: Element) => {
		const { top, height } = element.getBoundingClientRect();
		return top + height / 2;
	};
	const offset =
		(await badge.evaluate(center)) - (await header.evaluate(center));
	await grid.evaluate((el, offset) => {
		el.scrollTop = offset;
	}, offset);
	await expect
		.poll(() =>
			badge.evaluate((el) => {
				const { left, top, width, height } = el.getBoundingClientRect();
				return document
					.elementFromPoint(left + width / 2, top + height / 2)
					?.closest("th")?.textContent;
			}),
		)
		.toBe("Status");
});
