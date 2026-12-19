/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Locator, Page } from "@playwright/test";

type Scope = Page | Locator;

// By name, because a filter's popover is a dialog too.
const dialog = (page: Page) =>
	page.getByRole("dialog", { name: "Search Bridge Renewal Project" });
const box = (scope: Scope) =>
	scope.getByRole("combobox", { name: "Search this project" });
const button = (scope: Scope, name: string | RegExp) =>
	scope.getByRole("button", { name, exact: true });
const tab = (scope: Scope, name: string | RegExp) =>
	scope.getByRole("tab", { name, exact: true });
const tick = (scope: Scope, name: string) =>
	scope.getByRole("checkbox", { name, exact: true });
const openOnly = (scope: Scope) =>
	scope.getByRole("switch", { name: "Open only", exact: true });
const options = (scope: Scope) => scope.getByRole("option");
const opener = (scope: Scope) => scope.getByRole("button", { name: /^Search/ });

const tableSearch = (scope: Scope) =>
	scope.getByRole("searchbox", { name: "Search ID or element" });
const rowIds = (scope: Scope) => scope.locator("tbody th").allTextContents();
const title = (page: Page, name: string) =>
	page.getByRole("heading", { level: 2, name, exact: true });

/** The table's count, which is the first status on the page. */
const tableCount = (scope: Scope, text: string) =>
	expect(scope.getByRole("status").first()).toHaveText(text);
const untouched = "8 of 8 clashes in North span";

/** The line at the bottom of the panel. */
const panelCount = (scope: Scope, text: string) =>
	expect(scope.getByRole("status").last()).toHaveText(text);

/** The row that Enter opens, as a screen reader finds it. */
async function expectHighlighted(scope: Scope, text: string | RegExp) {
	await expect
		.poll(() =>
			box(scope).evaluate((input) => {
				const id = input.getAttribute("aria-activedescendant");
				const row = id ? document.getElementById(id) : null;
				return row?.textContent ?? null;
			}),
		)
		.toMatch(text);
}

const open = async (page: Page) => {
	await page.keyboard.press("ControlOrMeta+k");
	await expect(box(dialog(page))).toBeFocused();
};

test.describe("search dialog", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/#/search");
		await tableCount(page, untouched);
		await page.evaluate(() => document.fonts.ready);
	});

	test("opens, closes and gives focus back", async ({ page }) => {
		await page.keyboard.press("ControlOrMeta+k");
		// Straight away, as people do. No letter may get lost.
		await page.keyboard.type("deck");
		await expect(box(dialog(page))).toHaveValue("deck");
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toHaveCount(0);

		await opener(page).click();
		await expect(box(dialog(page))).toBeFocused();
		await expect(box(dialog(page))).toHaveValue("");
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toHaveCount(0);
		await expect(opener(page)).toBeFocused();

		await tableSearch(page).focus();
		await open(page);
		await button(dialog(page), "Close").click();
		await expect(dialog(page)).toHaveCount(0);
		await expect(tableSearch(page)).toBeFocused();
	});

	test("the shortcut works while something is closing, and inside the dialog", async ({
		page,
	}) => {
		await open(page);
		const search = dialog(page);
		await page.keyboard.type("deck");
		// Pressed again, it does nothing.
		await page.keyboard.press("ControlOrMeta+k");
		await expect(box(search)).toHaveValue("deck");
		await expect(box(search)).toBeFocused();

		// With no wait for the fade, in either case.
		await page.keyboard.press("Escape");
		await open(page);
		await expect(box(search)).toHaveValue("");
		await page.keyboard.press("Escape");
		await expect(search).toHaveCount(0);

		await button(page, "Filter").click();
		await expect(
			page.getByRole("dialog", { name: "Filter clashes" }),
		).toBeVisible();
		await page.keyboard.press("ControlOrMeta+k");
		await expect(search).toHaveCount(0);
		await page.keyboard.press("Escape");
		await open(page);
	});

	test("lists recent items and saved views before you type", async ({
		page,
	}) => {
		await open(page);
		const search = dialog(page);
		await expect(
			search.getByRole("group", { name: "Recent" }).getByRole("option"),
		).toHaveCount(5);
		await expect(
			search
				.getByRole("group", { name: "Saved views for clashes" })
				.getByRole("option"),
		).toHaveCount(2);
		await expect(search.getByRole("tab")).toHaveText([
			"All",
			"Places",
			"Clashes",
			"Documents",
		]);
		await expect(box(search)).toHaveAccessibleDescription(
			"Type slash to filter",
		);

		await expectHighlighted(search, /^C-102/);
		await page.keyboard.press("ArrowDown");
		await expectHighlighted(search, /^Deck/);
		await page.keyboard.press("ArrowUp");
		await expectHighlighted(search, /^C-102/);
		await expect(box(search)).toBeFocused();
	});

	test("counts results on each tab", async ({ page }) => {
		await open(page);
		const search = dialog(page);
		await page.keyboard.type("deck");
		await expect(search.getByRole("tab")).toHaveText([
			"All (4)",
			"Places (2)",
			"Clashes (1)",
			"Documents (1)",
		]);
		await expect(options(search)).toHaveCount(4);
		await panelCount(search, "4 results in Bridge Renewal Project");
		// These kinds share no fields.
		await expect(search.getByRole("checkbox")).toHaveCount(0);
		await tab(search, "Places (2)").click();
		await expect(box(search)).toBeFocused();
		await expect(options(search)).toHaveCount(2);
		await expect(search.getByRole("checkbox")).toHaveCount(0);

		await button(search, "Clear search").click();
		await expect(box(search)).toHaveValue("");
		await expect(box(search)).toBeFocused();
		await expect(dialog(page)).toBeVisible();
	});

	test("says when nothing matches, or when a filter hides it", async ({
		page,
	}) => {
		await open(page);
		const search = dialog(page);
		await page.keyboard.type("dekc");
		await expect(
			search.getByText("Nothing in this project matches “dekc”."),
		).toBeVisible();
		await panelCount(search, "No results in Bridge Renewal Project");

		await box(search).fill("deck");
		await tab(search, "Clashes (1)").click();
		await tick(search, "Open").click();
		await expect(
			search.getByText("No open clashes match “deck”."),
		).toBeVisible();
		await expect(
			search.getByText("1 clash does, but your filters hide it."),
		).toBeVisible();
		await expect(button(search, /^Show/)).toHaveCount(0);

		await button(search, "Clear filters").last().click();
		await expect(options(search)).toHaveCount(1);
		await expect(box(search)).toBeFocused();
	});

	test("filters documents, and leaves them in the dialog", async ({ page }) => {
		await open(page);
		const search = dialog(page);
		await page.keyboard.type("drain");
		await tab(search, "Documents (3)").click();
		await tick(search, "PDF").click();
		await tick(search, "Reports").click();
		await panelCount(search, "1 of 3 documents in Bridge Renewal Project");
		await expect(options(search)).toHaveText([/^Drain pipe loads\.pdf/]);
		await expect(button(search, /^Show/)).toHaveCount(0);

		// Each tab keeps its own ticks.
		await tab(search, "Clashes (3)").click();
		await panelCount(search, "3 of 3 clashes in Bridge Renewal Project");
	});

	test("a slash lists filters, then values, without leaving the box", async ({
		page,
	}) => {
		await open(page);
		const search = dialog(page);
		await page.keyboard.type("/");
		await expect(options(search)).toHaveText([
			/Status/,
			/Type/,
			/File type/,
			/Folder/,
		]);
		await box(search).fill("drain /st");
		await expect(options(search)).toHaveText([/Status/]);

		await page.keyboard.press("Enter");
		await expect(tab(search, "Clashes (3)")).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(options(search)).toHaveText([
			/^New.*1 clash/,
			/^Open.*2 clashes/,
			/^Resolved.*0 clashes/,
		]);
		await page.keyboard.press("ArrowDown");
		await expectHighlighted(search, /^Open/);
		await page.keyboard.press("Enter");
		await expect(box(search)).toHaveValue("drain");
		await expect(box(search)).toBeFocused();
		await expect(tick(search, "Open")).toBeChecked();
		await panelCount(search, "2 of 3 clashes in Bridge Renewal Project");
		await expectHighlighted(search, /^C-101/);
	});

	test("a slash lists only a tab's own filters", async ({ page }) => {
		await open(page);
		const search = dialog(page);
		await tab(search, "Clashes").click();
		await page.keyboard.type("/");
		await expect(options(search)).toHaveText([/Status/, /Type/]);
		await box(search).fill("");
		await tab(search, "Documents").click();
		await page.keyboard.type("/");
		await expect(options(search)).toHaveText([/File type/, /Folder/]);
	});

	test("a slash inside words is searched", async ({ page }) => {
		await open(page);
		const search = dialog(page);
		for (const [text, ids] of [
			["Drain pipe / Beam", [/^C-101/, /^C-201/]],
			["Deck/", []],
		] as const) {
			await box(search).fill("");
			await page.keyboard.type(text);
			await expect(options(search)).toHaveText([...ids]);
		}
	});

	test("says how to filter in the box, then in the footer", async ({
		page,
	}) => {
		await open(page);
		const search = dialog(page);
		const hint = search.getByText("Search this project, or type");
		const footer = search.getByText(/^Filter \/$/);
		await expect(hint).toBeVisible();
		await expect(footer).toHaveCount(0);
		await page.keyboard.type("drain");
		await expect(hint).toHaveCount(0);
		await expect(footer).toBeVisible();
		await tab(search, "Clashes (3)").click();
		await expect(footer).toHaveCount(0);
	});

	test("shows its clashes in the table, in place of the old filters", async ({
		page,
	}) => {
		// A filter that would hide everything found below.
		await button(page, "Filter").click();
		await page
			.getByRole("dialog")
			.getByRole("checkbox", { name: "Collision" })
			.click();
		await page.keyboard.press("Escape");
		await tableCount(page, "4 of 8 clashes in North span");

		await open(page);
		const search = dialog(page);
		await page.keyboard.type("drain");
		await tab(search, "Clashes (3)").click();
		await tick(search, "Open").click();
		// Only a draft so far.
		expect(await rowIds(page)).toHaveLength(4);
		await button(search, "Show 2 in table").click();

		await expect(search).toHaveCount(0);
		await expect(title(page, "Clash results")).toBeFocused();
		await tableCount(page, "2 of 14 clashes in Riverside bridge");
		expect(await rowIds(page)).toEqual(["C-101", "C-201"]);
		await expect(tableSearch(page)).toHaveValue("drain");
		await expect(openOnly(page)).toBeChecked();
		await expect(button(page, "Filter (1)")).toBeVisible();

		const layouts = page.getByRole("group", { name: "Layout" });
		for (const layout of ["Cards", "List"]) {
			await button(layouts, layout).click();
			await tableCount(page, "2 of 14 clashes in Riverside bridge");
			for (const id of ["C-101", "C-201"]) {
				await expect(page.getByText(id, { exact: true })).toBeVisible();
			}
		}
	});

	test("the table shows as many as the button says", async ({ page }) => {
		// Part of an ID, the end of an ID, a space at the end, and no words at all.
		for (const [text, found] of [
			["C-10", 8],
			["09", 1],
			["duct ", 4],
			["", 14],
		] as const) {
			await open(page);
			const search = dialog(page);
			await page.keyboard.type(text);
			await tab(search, /^Clashes/).click();
			await button(search, `Show ${found} in table`).click();
			await expect(search).toHaveCount(0);
			expect(await rowIds(page)).toHaveLength(found);
		}
	});

	test("closing leaves the table alone", async ({ page }) => {
		for (const close of ["Escape", "Close"]) {
			await open(page);
			const search = dialog(page);
			await page.keyboard.type("drain");
			await tab(search, /^Clashes/).click();
			await tick(search, "Open").click();
			if (close === "Close") await button(search, "Close").click();
			else await page.keyboard.press("Escape");
			await expect(search).toHaveCount(0);
			await tableCount(page, untouched);
			await expect(tableSearch(page)).toHaveValue("");
			await expect(button(page, "Filter")).toBeVisible();
		}
		// The draft is gone.
		await open(page);
		await tab(dialog(page), "Clashes").click();
		await expect(tick(dialog(page), "Open")).not.toBeChecked();
	});

	test("opening a place changes only the place", async ({ page }) => {
		await openOnly(page).click();
		await tableCount(page, "3 of 8 clashes in North span");
		await open(page);
		await page.keyboard.type("Pier 4");
		await tab(dialog(page), "Places (1)").click();
		await page.keyboard.press("Enter");
		await expect(dialog(page)).toHaveCount(0);
		await tableCount(page, "0 of 1 clashes in South span / Pier 4");
		await expect(openOnly(page)).toBeChecked();

		// It is now the most recent item.
		await open(page);
		await expectHighlighted(dialog(page), /^Pier 4/);
	});

	test("opening a saved view applies its filters", async ({ page }) => {
		await tableSearch(page).fill("Cable");
		await open(page);
		await options(dialog(page))
			.filter({ hasText: /^Open clearance/ })
			.click();
		await expect(dialog(page)).toHaveCount(0);
		await tableCount(page, "2 of 8 clashes in North span");
		expect(await rowIds(page)).toEqual(["C-101", "C-107"]);
		await expect(button(page, "Filter (2)")).toBeVisible();
		await expect(tableSearch(page)).toHaveValue("");
	});

	test("opening a clash or a document shows its details", async ({ page }) => {
		await openOnly(page).click();
		await open(page);
		await page.keyboard.press("Enter");
		await expect(title(page, "C-102")).toBeFocused();
		await expect(
			page.getByText(
				"Not in the table, because the filter Status: Open hides it.",
			),
		).toBeVisible();
		await tableCount(page, "3 of 8 clashes in North span");

		await open(page);
		await page.keyboard.type("loads");
		await page.keyboard.press("Enter");
		await expect(title(page, "Drain pipe loads.pdf")).toBeFocused();
		await button(page, "Close details").click();
		await expect(opener(page)).toBeFocused();
	});
});

test("on a phone, a button replaces the filter column", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 760 });
	await page.goto("/#/search");
	await opener(page).click();
	const search = dialog(page);
	await expect(box(search)).toBeFocused();
	await expect(search.getByText("or type")).toHaveCount(0);
	await page.keyboard.type("drain");
	await tab(search, "Clashes (3)").click();
	await expect(search.getByRole("checkbox")).toHaveCount(0);

	await button(search, "Filter").click();
	const popover = page.getByRole("dialog", { name: /^Filter/ });
	await tick(popover, "Open").click();
	await page.keyboard.press("Escape");
	// Escape closes one thing at a time.
	await expect(popover).toHaveCount(0);
	await expect(search).toBeVisible();

	await panelCount(search, "2 of 3 clashes in this project");
	await button(search, "Show 2 clashes").click();
	await expect(search).toHaveCount(0);
	await tableCount(page, "2 of 14 clashes in Riverside bridge");
});

test("choices differ as described", async ({ page }) => {
	await page.goto("/#/search/choices");
	const option = (question: string, name: string) =>
		page
			.locator("section")
			.filter({ has: page.getByRole("heading", { name: question }) })
			.locator("div")
			.filter({ has: page.locator(":scope > div > h3", { hasText: name }) })
			.last();

	// 1. The list opens under the box and has no tabs.
	const list = option("1. A dialog or a list?", "B. A list");
	await box(list).click();
	await page.keyboard.type("deck");
	await expect(options(page.getByRole("listbox"))).toHaveCount(
		// Choice 4 shows the same four results twice.
		4 + 2 * 4 + 2 * 2 + 2,
	);
	await expect(dialog(page)).toHaveCount(0);
	await page.keyboard.press("Enter");
	await tableCount(list, "4 of 4 clashes in North span / Deck");

	// 2. Only replacing gives the number on the button.
	const show = "2. What does “Show in table” do";
	for (const [name, result] of [
		["A. Replaces", "2 of 14 clashes in Riverside bridge"],
		["B. Adds", "0 of 8 clashes in North span"],
	]) {
		await opener(option(show, name)).click();
		await button(dialog(page), "Show 2 in table").click();
		await expect(dialog(page)).toHaveCount(0);
		await tableCount(option(show, name), result);
	}

	// 3. Ticks beside the results, or behind a button.
	const place = "3. Where do the filters sit?";
	await expect(tick(option(place, "A. In a"), "Open")).toBeChecked();
	const behind = option(place, "B. Behind");
	await expect(behind.getByRole("checkbox")).toHaveCount(0);
	await expect(button(behind, "Filter (1)")).toBeVisible();

	// 4. What Enter does before you press down.
	const first = "4. Is the first row highlighted?";
	const atOnce = option(first, "A. At once");
	await box(atOnce).click();
	await page.keyboard.press("Enter");
	await expect(atOnce.getByText("Opened North span / Deck.")).toBeVisible();
	const later = option(first, "B. Only after");
	await box(later).click();
	await page.keyboard.press("Enter");
	await expect(later.getByText(/^Opened/)).toHaveCount(0);
	await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Enter");
	await expect(later.getByText("Opened North span / Deck.")).toBeVisible();

	// 5. Where focus is after you pick a filter.
	const after = "5. What happens after you pick";
	const values = option(after, "A. Its values");
	await box(values).click();
	await page.keyboard.press("Enter");
	await expect(box(values)).toBeFocused();
	await expect(options(values)).toHaveCount(3);
	const ticks = option(after, "B. Focus moves");
	await box(ticks).click();
	await page.keyboard.press("Enter");
	await expect(tick(ticks, "New")).toBeFocused();
	await expect(box(ticks)).toHaveValue("drain");
});

for (const mode of ["light", "dark", "forced"] as const) {
	test(`the open dialog passes axe: ${mode}`, async ({ page }, testInfo) => {
		test.slow();
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		await page.goto("/#/search");
		await tableCount(page, untouched);
		await open(page);
		const search = dialog(page);
		const check = async (name: string) => {
			await page.waitForTimeout(400); // Lets fades finish.
			await page.screenshot({
				path: `${testInfo.config.rootDir}/../node_modules/.tmp/shots/${mode}-search-${name}.png`,
			});
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect
				.soft(
					violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`),
					name,
				)
				.toEqual([]);
		};
		await check("recent");
		await box(search).fill("dekc");
		await check("nothing");
		await box(search).fill("drain /st");
		await check("filters");
		await page.keyboard.press("Enter");
		await check("values");
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
		await check("clashes");
		await box(search).fill("deck");
		await check("hidden");
		await page.setViewportSize({ width: 390, height: 760 });
		await box(search).fill("drain");
		await check("phone");
	});
}
