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
	page.getByRole("searchbox", { name: "Search ID or title" }).first();
const count = (page: Page, text: string) =>
	expect(page.getByRole("status").first()).toHaveText(text);

/** The first prototype, which has the demo controls. */
const prototype = (page: Page) => page.locator("section").first();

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
	await dialog(page).getByRole("combobox", { name: "Account" }).fill(text);
	await page.keyboard.press("Enter");
}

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

test.beforeEach(async ({ page }) => {
	await page.goto("/#/filters/layouts");
	await count(page, "30 of 30 issues");
	// Text reflows when the font arrives, which moves what popovers hang from.
	await page.evaluate(() => document.fonts.ready);
});

test("the layouts show the same issues and chips", async ({ page }) => {
	const section = prototype(page);
	const layout = section.getByRole("group", { name: "Layout" });
	const ids = section.getByText(/^I-\d{3}$/);

	// Jane Doe's open issues, then a date, then a priority.
	await button(page, "Filter").first().click();
	await tick(page, "Open").click();
	await pickAccount(page, "jane.doe");
	await showFilterByTab(page);
	await radio(page, "Last 30 days").click();
	await closeList(page);

	const check = async (opts: { total: string; ids: string[] }) => {
		for (const name of ["Cards", "List", "Table"]) {
			await button(layout, name).click();
			await expect(button(layout, name)).toBeFocused();
			await count(page, opts.total);
			await expect(ids).toHaveText(opts.ids);
			await expect(chip(page, "Status: Open")).toBeVisible();
			await expect(
				chip(page, "Assigned to: Jane Doe (jane.doe)"),
			).toBeVisible();
			await expect(chip(page, /^Open date: /)).toBeVisible();
		}
	};
	await check({ total: "2 of 30 issues", ids: ["I-101", "I-102"] });

	await button(page, "Filter high priority").click();
	await radio(page, "Yes").click();
	await closeList(page);
	await expect(chip(page, "High priority: Yes")).toBeVisible();
	await check({ total: "1 of 30 issues", ids: ["I-101"] });

	// And the search, which carries over too.
	await search(page).fill("nothing");
	for (const name of ["Cards", "List", "Table"]) {
		await button(layout, name).click();
		await count(page, "0 of 30 issues");
		await expect(ids).toHaveCount(0);
		await expect(button(section, "Clear search and filters")).toBeVisible();
	}

	// One layout is always on.
	await button(layout, "Table").click();
	await expect(button(layout, "Table")).toHaveAttribute("aria-pressed", "true");
});

test("cards and the list name each field", async ({ page }) => {
	const section = prototype(page);
	const layout = section.getByRole("group", { name: "Layout" });
	await button(layout, "Cards").click();
	const card = section.getByRole("article").first();
	await expect(card.getByRole("heading")).toHaveText("I-101");
	await expect(card).toContainText("Bearing report fails to export");
	await expect(card).toContainText("Status: Open");
	await expect(card).toContainText("Assigned to: Jane Doe (jane.doe)");
	await expect(card).toContainText("High priority: Yes");

	await button(layout, "List").click();
	await expect(section.getByRole("list", { name: "Issues" })).toBeVisible();
	await expect(
		section.getByRole("listitem").first().locator("dt").first(),
	).toHaveText("Status:");
});

test("hiding a table column leaves the cards alone", async ({ page }) => {
	const section = prototype(page);
	const layout = section.getByRole("group", { name: "Layout" });
	await button(layout, "Table").click();
	await page
		.getByRole("checkbox", { name: "Hide the Assigned to column" })
		.click();
	await expect(section.getByRole("columnheader")).toHaveCount(6);
	await button(layout, "Cards").click();
	await expect(section.getByRole("article").first()).toContainText(
		"Assigned to:",
	);
});

test("an empty result in cards offers a way back", async ({ page }) => {
	const section = prototype(page);
	await button(section.getByRole("group", { name: "Layout" }), "Cards").click();
	await search(page).fill("nothing");
	await count(page, "0 of 30 issues");
	await button(section, "Clear search").last().click();
	await count(page, "30 of 30 issues");
});

test("layout options differ as described", async ({ page }) => {
	const option = (question: string, title: string) =>
		page
			.locator("section")
			.filter({ has: page.getByRole("heading", { name: question }) })
			.locator("div")
			.filter({ has: page.locator(":scope > div > h3", { hasText: title }) })
			.last();
	const term = (question: string, title: string) =>
		option(question, title).locator("dt").first();

	const labels = "Icons or words on the layout switch?";
	const cards = (title: string) =>
		button(option(labels, title).getByRole("group"), "Cards");
	await expect(cards("A. Icons")).toHaveText("");
	await expect(cards("B. Icons and words")).toHaveText("Cards");

	const placement = "Where does the layout switch sit?";
	const top = async (title: string, role: "group" | "searchbox") =>
		(await option(placement, title).getByRole(role).boundingBox())?.y ?? 0;
	const gap = async (title: string) =>
		(await top(title, "searchbox")) - (await top(title, "group"));
	expect(Math.abs(await gap("A. At the end"))).toBeLessThan(10);
	expect(await gap("B. On the line above")).toBeGreaterThan(20);

	const names = "Do cards and the list show field names?";
	const width = async (title: string) =>
		(await term(names, title).boundingBox())?.width ?? 0;
	expect(await width("A. Name and value")).toBeGreaterThan(20);
	expect(await width("B. Value as a tag")).toBeLessThan(2);
	await expect(
		option(names, "B. Value as a tag").locator("dd .MuiChip-root").first(),
	).toHaveText("Open");

	const marked = "Do cards say which fields are filtered?";
	await expect(term(marked, "A. In the bar only")).toHaveText("Status:");
	await expect(term(marked, "B. On every card too")).toHaveText(
		"Status (filtered):",
	);
});

test("the bar fits on one line when there is room", async ({ page }) => {
	const middles = await Promise.all(
		[
			page.getByRole("heading", { name: "Issues" }).first(),
			search(page),
			button(page, "Filter").first(),
			page.getByRole("group", { name: "Layout" }).first(),
		].map(async (locator) => {
			const box = await locator.boundingBox();
			return box ? box.y + box.height / 2 : Number.NaN;
		}),
	);
	expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(6);
});

for (const mode of ["light", "dark", "forced"] as const) {
	test(`layouts pass axe: ${mode}`, async ({ page }) => {
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		await page.goto("/#/filters/layouts");
		const layout = prototype(page).getByRole("group", { name: "Layout" });
		for (const name of ["Cards", "List", "Table"]) {
			await button(layout, name).click();
			// The layout's tooltip sits outside the page's landmarks. Close it.
			await page.mouse.move(0, 0);
			await page.keyboard.press("Escape");
			await expect(page.getByRole("tooltip")).toHaveCount(0);
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect
				.soft(
					violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`),
					name,
				)
				.toEqual([]);
		}
		await button(layout, "Cards").click();
		await page.mouse.move(0, 0);
		await search(page).fill("nothing");
		await expect(page.getByRole("tooltip")).toHaveCount(0);
		const { violations } = await new AxeBuilder({ page }).analyze();
		expect
			.soft(violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`))
			.toEqual([]);
	});
}

test("the page fits 320px", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	await page.goto("/#/filters/layouts");
	await count(page, "30 of 30 issues");
	const layout = prototype(page).getByRole("group", { name: "Layout" });
	for (const name of ["Cards", "List", "Table"]) {
		await button(layout, name).click();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - window.innerWidth,
		);
		expect(overflow, name).toBeLessThanOrEqual(0);
	}
});
