/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Locator, Page } from "@playwright/test";

const button = (scope: Page | Locator, name: string | RegExp) =>
	scope.getByRole("button", { name, exact: true });
const tick = (page: Page, name: string) =>
	page.getByRole("dialog").getByRole("checkbox", { name, exact: true });
const chip = (page: Page, name: string) =>
	page
		.getByRole("list", { name: "Filters that are on" })
		.first()
		.getByRole("button", { name, exact: true });
const search = (page: Page) =>
	page.getByRole("searchbox", { name: "Search ID or element" }).first();
const count = (page: Page, text: string) =>
	expect(page.getByRole("status").first()).toHaveText(text);
const rowIds = (page: Page) => page.locator("tbody th").allTextContents();

/**
 * The Filter bar page is on issues now (see issue-bar.spec.ts). The clash table
 * still lives in the first prototype of the Layouts page, so these tests use
 * that, with the Choices below it removed to leave one bar on the page.
 */
async function openClashTable(page: Page) {
	await page.goto("/#/filters/layouts");
	await page.evaluate(() => {
		for (const section of document.querySelectorAll(
			"main section:not([aria-label=Prototype])",
		)) {
			section.remove();
		}
	});
	await button(page.getByRole("group", { name: "Layout" }), "Table").click();
}

test.describe("filter bar", () => {
	test.beforeEach(async ({ page }) => {
		await openClashTable(page);
		await count(page, "8 of 8 clashes in North span");
		// Text reflows when the font arrives, which moves what popovers hang from.
		await page.evaluate(() => document.fonts.ready);
	});

	test("ticks, search and the count", async ({ page }) => {
		await button(page, "Filter").click();
		await tick(page, "New").click();
		await tick(page, "Open").click();
		await expect(page.getByRole("dialog").getByRole("status")).toHaveText(
			"5 of 8 clashes in North span",
		);
		await tick(page, "Clearance").click();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await count(page, "3 of 8 clashes in North span");
		expect(await rowIds(page)).toEqual(["C-101", "C-106", "C-107"]);
		await expect(button(page, "Filter (2)")).toBeFocused();
		await expect(
			page.getByRole("columnheader", { name: /^Status \(filtered\)/ }),
		).toBeVisible();

		await search(page).fill("Beam");
		await count(page, "2 of 8 clashes in North span");
		await expect(button(page, "Filter (2)")).toBeVisible();

		// Clears the filters and not the search.
		await button(page, "Clear filters").click();
		await expect(search(page)).toHaveValue("Beam");
		await count(page, "2 of 8 clashes in North span");
		await expect(button(page, "Filter")).toBeFocused();
	});

	test("IDs match from the start", async ({ page }) => {
		await search(page).fill("c-10");
		await count(page, "8 of 8 clashes in North span");
		await search(page).fill("c-104");
		await count(page, "1 of 8 clashes in North span");
		await search(page).fill("104");
		await count(page, "0 of 8 clashes in North span");
		await button(page.getByRole("main"), "Clear search").last().click();
		await count(page, "8 of 8 clashes in North span");
	});

	test("Open only is a shortcut to Status: Open", async ({ page }) => {
		const openOnly = page.getByRole("checkbox", { name: "Open only" });
		await openOnly.click();
		await count(page, "3 of 8 clashes in North span");
		await chip(page, "Status: Open").click();
		await tick(page, "New").click();
		await page.keyboard.press("Escape");
		await expect(openOnly).not.toBeChecked();
		await openOnly.click();
		await expect(chip(page, "Status: Open")).toBeVisible();
		await openOnly.click();
		await count(page, "8 of 8 clashes in North span");
	});

	test("the header and the chip edit one filter", async ({ page }) => {
		await button(page, "Filter status").click();
		await tick(page, "New").click();
		await tick(page, "Open").click();
		await page.keyboard.press("Escape");
		await expect(button(page, "Filter status")).toBeFocused();
		await chip(page, "Status: New or Open").click();
		await expect(tick(page, "New")).toBeChecked();
		await expect(tick(page, "Open")).toBeChecked();
		await expect(tick(page, "Resolved")).not.toBeChecked();
	});

	test("a chip stays put while its last value is unticked", async ({
		page,
	}) => {
		await page.getByRole("checkbox", { name: "Open only" }).click();
		await chip(page, "Status: Open").click();
		const dialog = page.getByRole("dialog");
		await expect(dialog).toBeVisible();
		await page.waitForTimeout(400); // It grows as it opens.
		const before = await dialog.boundingBox();
		await tick(page, "Open").click();
		const editing = page.getByText("Status: Any", { exact: true });
		await expect(editing).toBeVisible();
		const after = await dialog.boundingBox();
		expect(after?.x).toBe(before?.x);
		expect(after?.y).toBe(before?.y);
		await page.keyboard.press("Escape");
		await expect(editing).toHaveCount(0);
		await expect(button(page, "Filter")).toBeFocused();
	});

	test("removing a chip moves focus to the next one, then to Filter", async ({
		page,
	}) => {
		await button(page, "Filter").click();
		await tick(page, "Open").click();
		await tick(page, "Clearance").click();
		await page.keyboard.press("Escape");
		await chip(page, "Remove Status: Open").click();
		await expect(chip(page, "Type: Clearance")).toBeFocused();
		await chip(page, "Remove Type: Clearance").click();
		await expect(button(page, "Filter")).toBeFocused();
	});

	test("a hidden column keeps its filter", async ({ page }) => {
		await button(page, "Filter").click();
		for (const name of ["New", "Open", "Clearance"]) {
			await tick(page, name).click();
		}
		await page.keyboard.press("Escape");
		await page.getByRole("checkbox", { name: "Hide the Type column" }).click();
		await expect(page.getByRole("columnheader")).toHaveCount(3);
		await count(page, "3 of 8 clashes in North span");
		await chip(page, "Remove Type: Clearance").click();
		await count(page, "5 of 8 clashes in North span");
		await expect(page.getByRole("columnheader")).toHaveCount(3);
	});

	test("empty results say why", async ({ page }) => {
		await search(page).fill("Cable");
		await button(page, "Filter status").click();
		// The header stays, so its list does too.
		await tick(page, "Resolved").click();
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.keyboard.press("Escape");
		await count(page, "0 of 8 clashes in North span");
		await button(page, "Clear search and filters").click();
		await count(page, "8 of 8 clashes in North span");
		await expect(button(page, "Filter")).toBeFocused();

		await page.getByRole("checkbox", { name: "Open only" }).click();
		await page.getByRole("combobox", { name: "Model view" }).click();
		await page.getByRole("option", { name: "South span" }).click();
		await count(page, "0 clashes in South span");
		await expect(
			page.getByText("There are no clashes in South span."),
		).toBeVisible();
		await expect(chip(page, "Status: Open")).toBeVisible();
	});

	test("a failed load keeps the rows", async ({ page }) => {
		await page.getByRole("checkbox", { name: "Loading failed" }).click();
		await expect(page.getByRole("alert")).toContainText("Couldn't refresh");
		await count(page, "8 of 8 clashes in North span");
		await button(page, "Retry").click();
		await expect(page.getByRole("alert")).toHaveCount(0);
		await expect(
			page.getByRole("heading", { name: "Clash results" }),
		).toBeFocused();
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
		await expect(page.getByRole("dialog")).toBeVisible();
		expect(await press()).toBe(true);

		await page.goto("/#/filters");
		// Reloads, because the page no longer matches what React drew.
		await page.reload();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Filters: what we found",
		);
		expect(await press()).toBe(true);
	});
});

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
		page.getByRole("link", { name: "Choices", exact: true }),
	).toHaveAttribute("href", "#/filters/choices");
	await expect(page.getByText("North span")).toHaveCount(0);
});

test("three layouts share one set of filters", async ({ page }) => {
	await page.goto("/#/filters/layouts");
	await search(page).fill("Beam");
	await button(page, "Filter").first().click();
	await tick(page, "Clearance").click();
	await page.keyboard.press("Escape");

	const section = page.locator("section").first();
	const layout = section.getByRole("group", { name: "Layout" });
	for (const name of ["Cards", "List", "Table"]) {
		await button(layout, name).click();
		await expect(button(layout, name)).toBeFocused();
		await count(page, "2 of 8 clashes in North span");
		await expect(section.getByText(/^C-10\d$/)).toHaveText(["C-101", "C-107"]);
		await expect(chip(page, "Type: Clearance")).toBeVisible();
	}

	// One layout is always on.
	await button(layout, "Table").click();
	await expect(button(layout, "Table")).toHaveAttribute("aria-pressed", "true");

	// Hiding a table column leaves the cards alone.
	await page.getByRole("checkbox", { name: "Hide the Type column" }).click();
	await expect(section.getByRole("columnheader")).toHaveCount(3);
	await button(layout, "Cards").click();
	await expect(section.getByRole("article").first()).toContainText(
		"Type: Clearance",
	);
});

test("layout options differ as described", async ({ page }) => {
	await page.goto("/#/filters/layouts");
	const option = (question: string, title: string) =>
		page
			.locator("section")
			.filter({ has: page.getByRole("heading", { name: question }) })
			.locator("div")
			.filter({ has: page.locator(":scope > div > h3", { hasText: title }) })
			.last();

	const labels = "Icons or words on the layout switch?";
	const cards = (title: string) =>
		button(option(labels, title).getByRole("group"), "Cards");
	await expect(cards("A. Icons")).toHaveText("");
	await expect(cards("B. Icons and words")).toHaveText("Cards");
	await expect(cards("B. Icons and words").locator("svg.🥝Icon")).toBeVisible();

	const placement = "Where does the layout switch sit?";
	const top = async (title: string, role: "group" | "searchbox") =>
		(await option(placement, title).getByRole(role).boundingBox())?.y ?? 0;
	const gap = async (title: string) =>
		(await top(title, "searchbox")) - (await top(title, "group"));
	expect(Math.abs(await gap("A. At the end"))).toBeLessThan(10);
	expect(await gap("B. On the line above")).toBeGreaterThan(20);

	const names = "Do cards and the list show field names?";
	const term = (question: string, title: string) =>
		option(question, title).locator("dt").first();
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
	await page.goto("/#/filters/layouts");
	const middles = await Promise.all(
		[
			page.getByRole("heading", { name: "Clash results" }).first(),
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
	test(`open lists and empty results pass axe: ${mode}`, async ({
		page,
	}, testInfo) => {
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		await openClashTable(page);
		const check = async (name: string) => {
			await page.screenshot({
				path: `${testInfo.config.rootDir}/../node_modules/.tmp/shots/${mode}-filters-${name}.png`,
			});
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect
				.soft(
					violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`),
					name,
				)
				.toEqual([]);
		};

		await button(page, "Filter").click();
		for (const name of ["New", "Open", "Clearance"]) {
			await tick(page, name).click();
		}
		await page.waitForTimeout(400); // Lets the popover finish fading in.
		await check("popover");
		await page.keyboard.press("Escape");

		await chip(page, "Status: New or Open").click();
		await page.waitForTimeout(400);
		await check("chip");
		await page.keyboard.press("Escape");

		await page.getByRole("checkbox", { name: "Loading failed" }).click();
		await search(page).fill("nothing");
		await check("empty-and-failed");
	});
}
