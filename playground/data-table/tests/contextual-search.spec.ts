/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Locator, Page } from "@playwright/test";

type Scope = Page | Locator;

const shell = (page: Page) => page.locator("[data-contextual-search]");
/** The one search field. A filter's own search is in a popover, outside the shell. */
const field = (page: Page) => shell(page).getByRole("searchbox");
const picker = (page: Page) =>
	shell(page).getByRole("button", { name: /^Search in:/ });
const button = (scope: Scope, name: string | RegExp) =>
	scope.getByRole("button", { name, exact: true });
/** The quick filter, which is a switch here. */
const openOnly = (scope: Scope) =>
	scope.getByRole("switch", { name: "Open only", exact: true });
const title = (page: Page, name: string) =>
	shell(page).getByRole("heading", { level: 2, name, exact: true });

const tree = (page: Page) => shell(page).getByRole("list", { name: /^Places/ });
const places = (page: Page) => tree(page).getByRole("button");
const place = (page: Page, name: RegExp) =>
	tree(page).getByRole("button", { name });
const results = (page: Page) => shell(page).locator("[data-section=issues]");
const rowIds = (page: Page) =>
	shell(page).locator("tbody th").allTextContents();
const projectRow = (page: Page, name: RegExp) =>
	shell(page).locator("[data-key]").filter({ hasText: name });
const preview = (page: Page) =>
	shell(page).getByRole("region", { name: /^I-|Deck|\.pdf|\.dgn/ });

type Target = "Issues" | "Places" | "Project";

const expectTarget = (page: Page, target: Target) =>
	expect(picker(page)).toHaveAccessibleName(`Search in: ${target}`);
/** The count on screen, which follows every letter. */
const expectCount = (
	page: Page,
	which: "issues" | "places" | "project",
	text: string,
) => expect(shell(page).locator(`[data-count=${which}]`)).toHaveText(text);

const startCount = "6 of 14 issues in North span";
const startRows = ["I-101", "I-103", "I-109", "I-110", "I-122", "I-126"];

const accountBox = (page: Page) =>
	page.getByRole("dialog").getByRole("combobox", { name: "Account" });
/** Picks the first account found, then closes the list and the filter. */
async function pickAccount(page: Page, name: string) {
	await accountBox(page).fill(name);
	await page.keyboard.press("Enter");
	// An open list takes the first Escape for itself.
	const openList = page
		.getByRole("dialog")
		.locator("[aria-expanded=true][role=combobox]");
	if (await openList.count()) {
		await page.keyboard.press("Escape");
		await expect(openList).toHaveCount(0);
	}
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Everything that decides what the table shows. */
async function expectTable(
	page: Page,
	table: { count: string; rows: string[]; search?: string; openOnly?: boolean },
) {
	await expectCount(page, "issues", table.count);
	expect(await rowIds(page)).toEqual(table.rows);
	const chip = results(page).getByRole("button", { name: /^Search: / });
	if (table.search) await expect(chip).toHaveText(`Search: “${table.search}”`);
	else await expect(chip).toHaveCount(0);
	if (table.openOnly === false) {
		await expect(openOnly(results(page))).not.toBeChecked();
	} else await expect(openOnly(results(page))).toBeChecked();
}

const pick = async (page: Page, target: Target) => {
	await picker(page).click();
	await page
		.getByRole("menuitemradio", { name: new RegExp(`^${target}`) })
		.click();
	await expectTarget(page, target);
	// A choice is made to type, so the field is next.
	await expect(field(page)).toBeFocused();
};

/** False when the page has taken the key from the browser. */
const pressFind = (page: Page) =>
	page.evaluate(() => {
		const mac = /mac/i.test(navigator.platform);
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

test.beforeEach(async ({ page }) => {
	await page.goto("/#/contextual-search");
	await expectCount(page, "issues", startCount);
	await page.evaluate(() => document.fonts.ready);
});

test("opens on a working example that searches issues", async ({ page }) => {
	await expectTarget(page, "Issues");
	await expectTable(page, { count: startCount, rows: startRows });
	// The same seven as the Filter bar page.
	await expect(results(page).getByRole("columnheader")).toHaveText([
		/^ID/,
		/^Title/,
		/^Status/,
		/^Assigned to/,
		/^Open date/,
		/^Users affected/,
		/^High priority/,
	]);
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);
	await expect(field(page)).toHaveAccessibleName("Search issues in North span");
	// The page takes no focus for itself.
	await expect(field(page)).not.toBeFocused();
	await expect(
		page.getByRole("link", { name: "Search dialog", exact: true }),
	).toHaveAttribute("href", "#/search");
});

test("“deck” finds 0 open issues, 2 places and 5 project results", async ({
	page,
}) => {
	await field(page).fill("deck");
	const empty = { count: "0 of 14 issues in North span", rows: [] };
	await expectTable(page, { ...empty, search: "deck" });
	await expect(
		results(page).getByText("No issues match “deck” with Status: Open."),
	).toBeVisible();

	await pick(page, "Places");
	await expect(field(page)).toHaveValue("");
	await field(page).fill("deck");
	await expectCount(page, "places", "2 places match “deck”");
	await expect(places(page)).toHaveCount(2);
	await expect(places(page).first()).toHaveAccessibleName(
		/^Deck\s+in Riverside bridge \/ North span\s*, 0 of 5 issues match$/,
	);
	await expectTable(page, { ...empty, search: "deck" });

	await pick(page, "Project");
	await expect(field(page)).toHaveValue("");
	await field(page).fill("deck");
	await expectCount(page, "project", "5 results in Bridge Renewal Project");
	await expect(shell(page).locator("[data-key]")).toHaveCount(5);
	await expect(shell(page).locator("[data-table-summary]")).toHaveText(
		"Your table is unchanged: 0 of 14 issues in North span, search “deck”",
	);

	// Looking at an issue says why the table doesn't have it.
	const row = projectRow(page, /I-124/);
	await row.click();
	await expect(row).toHaveAttribute("aria-expanded", "true");
	await expect(preview(page)).toContainText("Hidden by Status: Open");
	await expect(preview(page)).toContainText("This issue has Status: Closed.");

	// Escape closes one thing at a time, and gives focus back.
	await page.keyboard.press("Escape");
	await expect(preview(page)).toHaveCount(0);
	await expect(row).toBeFocused();
	await expectTarget(page, "Project");
	await page.keyboard.press("Escape");
	// Back where the project was opened from, with that target's own words.
	await expectTarget(page, "Places");
	await expect(field(page)).toHaveValue("deck");
	await expectTable(page, { ...empty, search: "deck" });

	// The project still has its words, for another look.
	await pick(page, "Project");
	await expect(field(page)).toHaveValue("deck");
	await expectCount(page, "project", "5 results in Bridge Renewal Project");
});

test("a click or focus in a section sets the target, and hover doesn't", async ({
	page,
}) => {
	// A click on something that can't take focus counts too.
	await title(page, "Places").click();
	await expectTarget(page, "Places");
	await expect(field(page)).not.toBeFocused();
	await expect(shell(page).getByText("Search covers places")).toBeAttached();
	await expect(field(page)).toHaveAccessibleName("Search places");

	await shell(page).locator("[data-count=issues]").click();
	await expectTarget(page, "Issues");
	await expect(field(page)).not.toBeFocused();

	await place(page, /^Riverside bridge/).hover();
	await expectTarget(page, "Issues");

	// Tab from the field goes into the tree, then on to the issues.
	await field(page).focus();
	await expectTarget(page, "Issues");
	await page.keyboard.press("Tab");
	await expect(place(page, /^Riverside bridge/)).toBeFocused();
	await expectTarget(page, "Places");
	await openOnly(results(page)).focus();
	await expectTarget(page, "Issues");
	await expectTable(page, { count: startCount, rows: startRows });
});

test("the project's name opens Project, and Escape goes back to it", async ({
	page,
}) => {
	const name = button(shell(page), "Search Bridge Renewal Project");
	await expect(name).toHaveAttribute("aria-pressed", "false");
	await name.click();
	await expectTarget(page, "Project");
	await expect(name).toHaveAttribute("aria-pressed", "true");
	await expect(field(page)).toBeFocused();
	// Nothing in the table changed by going there.
	await page.keyboard.press("Escape");
	await expectTarget(page, "Issues");
	await expect(name).toBeFocused();
	await expectTable(page, { count: startCount, rows: startRows });
});

test("each target keeps its own words", async ({ page }) => {
	await field(page).fill("export");
	const exported = {
		count: "2 of 14 issues in North span",
		rows: ["I-101", "I-110"],
		search: "export",
	};
	await expectTable(page, exported);

	await pick(page, "Places");
	await expect(field(page)).toHaveValue("");
	// Typing keeps the target, whatever the lists do.
	await page.keyboard.type("pier");
	await expectTarget(page, "Places");
	await expect(places(page)).toHaveCount(2);
	await expectTable(page, exported);

	// By pointer.
	await title(page, "Issue results").click();
	await expectTarget(page, "Issues");
	await expect(field(page)).toHaveValue("export");
	await expect(places(page)).toHaveCount(2);

	// By keyboard.
	await places(page).first().focus();
	await expectTarget(page, "Places");
	await expect(field(page)).toHaveValue("pier");
	await expectTable(page, exported);

	await pick(page, "Project");
	await expect(field(page)).toHaveValue("");
	await page.keyboard.type("bearing");
	await pick(page, "Issues");
	await expect(field(page)).toHaveValue("export");
	await expectTable(page, exported);
	await pick(page, "Places");
	await expect(field(page)).toHaveValue("pier");
	await pick(page, "Project");
	await expect(field(page)).toHaveValue("bearing");
});

test("picking a place changes the place and keeps the rest", async ({
	page,
}) => {
	await field(page).fill("large");
	await page.getByRole("combobox", { name: /Sort by/ }).click();
	await page.getByRole("option", { name: "Sort: Title" }).click();
	await pick(page, "Places");
	await page.keyboard.type("pier");
	// Down goes into the list, and up comes back.
	await page.keyboard.press("ArrowDown");
	await expect(places(page).first()).toBeFocused();
	await page.keyboard.press("ArrowUp");
	await expect(field(page)).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(places(page).first()).toBeFocused();
	// Nothing has moved yet.
	await expectTable(page, {
		count: "1 of 14 issues in North span",
		rows: ["I-109"],
		search: "large",
	});

	await places(page).first().click();
	await expectTable(page, {
		count: "0 of 5 issues in North span / Pier 3",
		rows: [],
		search: "large",
	});
	await expect(places(page).first()).toHaveAttribute("aria-current", "true");
	await expectTarget(page, "Places");
	await expect(field(page)).toHaveValue("pier");
	await expect(page.getByRole("combobox", { name: /Sort by/ })).toHaveText(
		"Sort: Title",
	);

	// One filter hides the issue, so that one is offered, and nothing else goes.
	await button(results(page), "Remove Status · 1 result").click();
	await expectTable(page, {
		count: "1 of 5 issues in North span / Pier 3",
		rows: ["I-107"],
		search: "large",
		openOnly: false,
	});
	await expect(title(page, "Issue results")).toBeFocused();
});

test("a search inside a filter only narrows that filter's options", async ({
	page,
}) => {
	await button(results(page), "Filter (1)").click();
	const popover = page.getByRole("dialog", { name: "Filter issues" });
	await popover.getByRole("tab", { name: "Assigned to" }).click();
	await accountBox(page).fill("Jane Doe");
	await expect(popover.getByRole("option")).toHaveCount(2);
	// The table's search, rows and target are as they were.
	await expect(field(page)).toHaveValue("");
	expect(await rowIds(page)).toEqual(startRows);

	// The shortcuts leave a text box in a popover alone.
	await page.keyboard.press("ControlOrMeta+k");
	await expect(popover).toBeVisible();
	expect(await pressFind(page)).toBe(true);

	await pickAccount(page, "Jane Doe");
	await expectTarget(page, "Issues");
	// Only the Jane Doe with that login.
	await expectTable(page, {
		count: "2 of 14 issues in North span",
		rows: ["I-101", "I-103"],
	});

	// The same control from the column header and from the chip.
	await button(results(page), "Filter assigned to").click();
	const header = page.getByRole("dialog", { name: "Assigned to filter" });
	await expect(header.getByRole("combobox", { name: "Account" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(header).toHaveCount(0);

	// Clearing filters keeps the place and the search.
	await field(page).fill("pier");
	await button(results(page), "Clear filters").click();
	await expectTable(page, {
		count: "2 of 14 issues in North span",
		rows: ["I-105", "I-126"],
		search: "pier",
		openOnly: false,
	});
});

test("words go to the project only when asked", async ({ page }) => {
	await field(page).fill("deck");
	await button(results(page), "Search this project · 5 results").click();
	await expectTarget(page, "Project");
	await expect(field(page)).toHaveValue("deck");
	await expect(field(page)).toBeFocused();
	await expectCount(page, "project", "5 results in Bridge Renewal Project");

	// From the picker, for words that do find issues here.
	await pick(page, "Issues");
	await field(page).fill("drain");
	await picker(page).click();
	await page
		.getByRole("menuitem", { name: "Search this project for “drain”" })
		.click();
	await expectTarget(page, "Project");
	await expect(field(page)).toHaveValue("drain");
	await expectCount(page, "project", "4 results in Bridge Renewal Project");

	// The table still has its own search.
	await button(shell(page), "Back to table").click();
	await expect(title(page, "Issue results")).toBeFocused();
	await expectTarget(page, "Issues");
	await expectTable(page, {
		count: "1 of 14 issues in North span",
		rows: ["I-122"],
		search: "drain",
	});
});

test("shows project issues in the table once, with a way back", async ({
	page,
}) => {
	await page.getByRole("combobox", { name: /Sort by/ }).click();
	await page.getByRole("option", { name: "Sort: Assigned to" }).click();
	await button(results(page), "List").click();

	await page.keyboard.press("ControlOrMeta+k");
	await expectTarget(page, "Project");
	await expect(field(page)).toBeFocused();
	await page.keyboard.type("miss");
	await expectCount(page, "project", "3 results in Bridge Renewal Project");
	await openOnly(shell(page)).check();
	await expectCount(page, "project", "2 results in Bridge Renewal Project");

	// What the button will do, before it is pressed.
	const summary = shell(page).getByRole("region", {
		name: "Show 2 issues in the table",
	});
	await expect(summary).toContainText(
		"I-122, I-130. The table would show 2 of 30 issues in Riverside bridge.",
	);
	const lines = summary.locator("dl > div");
	await expect(lines).toHaveText([
		"Placefrom North span to Riverside bridge",
		"Searchfrom None to miss",
		"StatusOpen (no change)",
	]);
	await expect(shell(page).locator("[data-table-summary]")).toHaveText(
		`Your table is unchanged: ${startCount}`,
	);

	await button(summary, "Show 2 in table").click();
	await expect(title(page, "Issue results")).toBeFocused();
	await expectTarget(page, "Issues");
	await expect(field(page)).toHaveValue("miss");
	await expectCount(page, "issues", "2 of 30 issues in Riverside bridge");
	const list = results(page).getByRole("list", { name: "Issue results" });
	// By name: Marco, then Olga.
	await expect(list.getByRole("listitem")).toHaveText([/^I-130/, /^I-122/]);
	await expect(place(page, /^Riverside bridge/)).toHaveAttribute(
		"aria-current",
		"true",
	);
	// Sort and layout are as they were.
	await expect(page.getByRole("combobox", { name: /Sort by/ })).toHaveText(
		"Sort: Assigned to",
	);
	await expect(button(results(page), "List")).toHaveAttribute(
		"aria-pressed",
		"true",
	);

	const notice = results(page)
		.getByRole("status")
		.filter({ hasText: "Showing" });
	await expect(notice).toContainText(
		"Showing 2 of 30 issues in Riverside bridge. Place and search changed. Your sort, columns and layout stayed the same.",
	);
	await button(notice, "Undo").click();
	await expect(notice).toHaveCount(0);
	await expect(title(page, "Issue results")).toBeFocused();
	await expectCount(page, "issues", startCount);
	await expect(list.getByRole("listitem")).toHaveText([
		/^I-101/,
		/^I-103/,
		/^I-109/,
		/^I-110/,
		/^I-126/,
		/^I-122/,
	]);
	await expect(field(page)).toHaveValue("");
	await expect(openOnly(results(page))).toBeChecked();
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);

	// The draft is still there.
	await page.keyboard.press("ControlOrMeta+k");
	await expect(field(page)).toHaveValue("miss");
	await expect(openOnly(shell(page))).toBeChecked();
});

test("hides columns and keeps everything else", async ({ page }) => {
	const headers = results(page).getByRole("columnheader");
	const popover = page.getByRole("dialog", { name: "Filter issues" });
	const filterButton = button(results(page), "Filter (1)");
	const columnsTab = popover.getByRole("tab", { name: "Columns" });
	const box = (name: string) =>
		popover.getByRole("checkbox", { name, exact: true });

	await page.getByRole("combobox", { name: /Sort by/ }).click();
	await page.getByRole("option", { name: "Sort: Users affected" }).click();
	const before = { count: startCount, rows: await rowIds(page) };
	expect(before.rows).not.toEqual(startRows);

	await filterButton.click();
	await expect(button(popover, "Clear filters")).toBeVisible();
	await columnsTab.click();
	// It would seem to be about the columns here.
	await expect(button(popover, "Clear filters")).toHaveCount(0);
	await expect(popover.getByRole("checkbox")).toHaveCount(7);
	// The ID names each row, so it stays.
	await expect(box("ID")).toBeChecked();
	await expect(box("ID")).toBeDisabled();
	await box("Status").uncheck();
	await box("Users affected").uncheck();
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);

	const left = [
		/^ID/,
		/^Title/,
		/^Assigned to/,
		/^Open date/,
		/^High priority/,
	];
	await expect(filterButton).toBeFocused();
	await expect(headers).toHaveText(left);
	// The filter and the sort were on the columns that went.
	await expectTable(page, before);

	// Kept through another layout, and a look at the project.
	await button(results(page), "List").click();
	await filterButton.click();
	await expect(popover.getByRole("tab")).toHaveText([
		"Filter by",
		"Assigned to",
	]);
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);
	await button(results(page), "Table").click();
	await expect(headers).toHaveText(left);
	await pick(page, "Project");
	await page.keyboard.press("Escape");
	await expect(headers).toHaveText(left);

	await filterButton.click();
	await columnsTab.click();
	await button(popover, "Show all columns").click();
	await expect(popover).toHaveCount(0);
	await expect(filterButton).toBeFocused();
	await expect(headers).toHaveCount(7);
	await expectTable(page, before);
});

for (const width of [1380, 390]) {
	test(`the filter keeps its size and place from tab to tab at ${width}px`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 760 });
		await button(results(page), "Filter (1)").click();
		const popover = page.getByRole("dialog", { name: "Filter issues" });
		await expect(popover).toBeVisible();
		await page.waitForTimeout(400); // Lets it finish growing.
		const before = await popover.boundingBox();
		for (const name of ["Assigned to", "Columns", "Filter by"]) {
			await popover.getByRole("tab", { name }).click();
			await expect(popover.getByRole("tabpanel")).toHaveAccessibleName(name);
			await page.waitForTimeout(100);
			expect(await popover.boundingBox(), name).toEqual(before);
		}

		// "Show all columns" comes up where "Clear filters" was, so that fits too.
		await popover.getByRole("tab", { name: "Columns" }).click();
		await popover.getByRole("checkbox", { name: "Title" }).uncheck();
		await expect(button(popover, "Show all columns")).toBeVisible();
		await page.waitForTimeout(100);
		expect(await popover.boundingBox()).toEqual(before);
	});
}

test("the filter closes from a button that Tab reaches", async ({ page }) => {
	const filterButton = button(results(page), "Filter (1)");
	const popover = page.getByRole("dialog", { name: "Filter issues" });
	await filterButton.click();
	await popover.getByRole("tab", { name: "Columns" }).click();
	await popover.getByRole("checkbox", { name: "Title" }).uncheck();

	// Straight after the tabs.
	await popover.getByRole("tab", { name: "Columns" }).focus();
	await page.keyboard.press("Tab");
	await expect(button(popover, "Close")).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(popover).toHaveCount(0);
	await expect(filterButton).toBeFocused();
	// Closing keeps what was changed.
	await expect(results(page).getByRole("columnheader")).toHaveCount(6);
});

test("the row under the bar has the search, and no chip for Open only", async ({
	page,
}) => {
	const chips = results(page).getByRole("list", { name: /that are on$/ });
	const clear = button(results(page), "Clear filters");
	const statusHeader = results(page)
		.getByRole("columnheader", { name: /^Status/ })
		.getByRole("button");
	const popover = page.getByRole("dialog", { name: "Status filter" });
	// The switch says it already.
	await expect(openOnly(results(page))).toBeChecked();
	await expect(chips).toHaveCount(0);
	await expect(clear).toHaveCount(0);

	// A search has its own way to clear it.
	await field(page).fill("drain");
	await expect(chips.getByRole("listitem")).toHaveText([/^Search: “drain”/]);
	await expect(clear).toHaveCount(0);

	// More than the switch can say needs a chip, after the search.
	await statusHeader.click();
	await popover.getByRole("checkbox", { name: "Closed" }).check();
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);
	await expect(openOnly(results(page))).not.toBeChecked();
	await expect(chips.getByRole("listitem")).toHaveText([
		/^Search: “drain”/,
		/^Status: /,
	]);
	await expect(clear).toBeVisible();

	// Back to only Open from the chip, which then goes, so focus moves on.
	await chips
		.getByRole("button", { name: /^Status: / })
		.first()
		.click();
	await popover.getByRole("checkbox", { name: "Closed" }).uncheck();
	await expect(openOnly(shell(page))).toBeChecked();
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);
	await expect(chips.getByRole("listitem")).toHaveText([/^Search: “drain”/]);
	await expect(button(results(page), "Filter (1)")).toBeFocused();

	await button(chips, /^Clear search/).click();
	await expect(chips).toHaveCount(0);
	await expect(title(page, "Issue results")).toBeFocused();
	await expectTable(page, { count: startCount, rows: startRows });
});

test("header and chip filters have a close button too", async ({ page }) => {
	const popover = page.getByRole("dialog", { name: "Status filter" });
	const header = results(page)
		.getByRole("columnheader", { name: /^Status/ })
		.getByRole("button");
	// Open alone has no chip, because the switch shows it.
	await header.click();
	await popover.getByRole("checkbox", { name: "Closed" }).check();
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);
	const rows = await rowIds(page);

	const openers = [
		header,
		results(page)
			.getByRole("list", { name: "Filters that are on" })
			.getByRole("button", { name: /^Status: / })
			.first(),
	];
	for (const opener of openers) {
		await opener.click();
		await expect(popover).toBeVisible();
		await page.keyboard.press("Tab");
		await expect(button(popover, "Close")).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(popover).toHaveCount(0);
		await expect(opener).toBeFocused();
	}
	expect(await rowIds(page)).toEqual(rows);
});

test("a change of your own takes the undo away", async ({ page }) => {
	await pick(page, "Project");
	await page.keyboard.type("deck");
	// From the field, down goes to the first result.
	await page.keyboard.press("ArrowDown");
	await expect(shell(page).locator("[data-key]").first()).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(preview(page)).toContainText(
		"Going there changes only the place.",
	);
	await button(preview(page), "Go to North span / Deck · 2 results").click();
	await expectTable(page, {
		count: "2 of 5 issues in North span / Deck",
		rows: ["I-101", "I-122"],
	});
	const notice = results(page)
		.getByRole("status")
		.filter({ hasText: "Showing" });
	await expect(notice).toContainText("Place changed.");
	await openOnly(results(page)).uncheck();
	await expect(notice).toHaveCount(0);
	await expectCount(page, "issues", "5 of 5 issues in North span / Deck");
});

test("every button's count is what pressing it shows", async ({ page }) => {
	// The project's own ticks count towards an offer to search it.
	await pick(page, "Project");
	await page.keyboard.type("miss");
	await openOnly(shell(page)).check();
	await expectCount(page, "project", "2 results in Bridge Renewal Project");
	await button(shell(page), "Back to table").click();
	await field(page).fill("deck");
	await button(results(page), "Search this project · 4 results").click();
	await expect(field(page)).toHaveValue("deck");
	await expectCount(page, "project", "4 results in Bridge Renewal Project");
	await button(shell(page), "Back to table").click();

	// Emil Okafor has no open issue here, so clearing the search alone shows none.
	await field(page).fill("");
	await button(results(page), "Filter (1)").click();
	await page.getByRole("tab", { name: "Assigned to" }).click();
	await pickAccount(page, "Emil Okafor");
	await field(page).fill("handrail");
	await expectCount(page, "issues", "0 of 14 issues in North span");
	await expect(
		results(page).getByRole("button", { name: /^Clear search · / }),
	).toHaveCount(0);
	await button(results(page), "Clear search and filters · 14 results").click();
	await expect(title(page, "Issue results")).toBeFocused();
	await expectTable(page, {
		count: "14 of 14 issues in North span",
		rows: [
			"I-101",
			"I-103",
			"I-105",
			"I-106",
			"I-107",
			"I-108",
			"I-109",
			"I-110",
			"I-115",
			"I-119",
			"I-122",
			"I-124",
			"I-126",
			"I-128",
		],
		openOnly: false,
	});
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);
});

test("an issue that two things hide is shown in one step", async ({ page }) => {
	await pick(page, "Project");
	await page.keyboard.type("handrail");
	// I-117 is closed and in South span: the table has Open only in North span.
	await projectRow(page, /I-117/).click();
	await expect(preview(page)).toContainText("Hidden by 2 things");
	await expect(preview(page)).toContainText(
		"Your table shows North span. This issue has Status: Closed.",
	);
	await expect(preview(page)).toContainText(
		"Change place from North span to South span / Deck",
	);
	await expect(preview(page)).toContainText("Remove Status: Open");
	await button(preview(page), "Show it in the table · 6 results").click();
	await expectTable(page, {
		count: "6 of 6 issues in South span / Deck",
		rows: ["I-112", "I-113", "I-117", "I-118", "I-120", "I-121"],
		openOnly: false,
	});
	const notice = results(page)
		.getByRole("status")
		.filter({ hasText: "Showing" });
	await expect(notice).toContainText("Place and filters changed.");
	await button(notice, "Undo").click();
	await expectTable(page, { count: startCount, rows: startRows });
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);
});

test("the reveal preview names the search and filter it will remove", async ({
	page,
}) => {
	await field(page).fill("drain");
	await pick(page, "Project");
	await field(page).fill("deck");
	await projectRow(page, /I-124/).click();
	await expect(preview(page)).toContainText("Clear search “drain”");
	await expect(preview(page)).toContainText("Remove Status: Open");
});

test("reopening Project selects its restored query before typing", async ({
	page,
}) => {
	await field(page).fill("deck");
	await page.keyboard.press("ControlOrMeta+k");
	await field(page).fill("drain");
	await page.keyboard.press("Escape");
	await page.keyboard.press("ControlOrMeta+k");
	await page.keyboard.type("pier");
	await expect(field(page)).toHaveValue("pier");
	await page.keyboard.press("Escape");
	await expect(field(page)).toHaveValue("deck");
});

test("the shortcuts go to the right search", async ({ page }) => {
	// Find goes to the section's search, and a second press is the browser's.
	await openOnly(results(page)).focus();
	expect(await pressFind(page)).toBe(false);
	await expect(field(page)).toBeFocused();
	await expectTarget(page, "Issues");
	expect(await pressFind(page)).toBe(true);

	await place(page, /^South span/).focus();
	await page.keyboard.press("ControlOrMeta+f");
	await expect(field(page)).toBeFocused();
	await expectTarget(page, "Places");
	await page.keyboard.type("abut");

	// The project opens from anywhere, and Escape goes back there.
	await place(page, /^Abutment/)
		.first()
		.focus();
	await page.keyboard.press("ControlOrMeta+k");
	await expectTarget(page, "Project");
	await expect(field(page)).toBeFocused();
	await page.keyboard.type("pier");
	// Again from the field: still the project, and the browser doesn't get it.
	await page.keyboard.press("ControlOrMeta+k");
	await expectTarget(page, "Project");
	await expect(field(page)).toHaveValue("pier");
	await page.keyboard.press("Escape");
	await expectTarget(page, "Places");
	await expect(field(page)).toHaveValue("abut");
	// The tree is new, so focus is on the place the table shows.
	await expect(tree(page).locator(":focus")).toHaveCount(1);

	// Find from the project goes back to the section's search.
	await page.keyboard.press("ControlOrMeta+k");
	await expect(field(page)).toHaveValue("pier");
	expect(await pressFind(page)).toBe(false);
	await expectTarget(page, "Places");
	await expect(field(page)).toBeFocused();
	await expect(field(page)).toHaveValue("abut");

	// A menu that is open keeps the keys.
	await picker(page).click();
	await expect(page.getByRole("menu")).toBeVisible();
	await page.keyboard.press("ControlOrMeta+k");
	await expectTarget(page, "Places");
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu")).toHaveCount(0);
	await expect(picker(page)).toBeFocused();
	await expectTable(page, { count: startCount, rows: startRows });
});

test("says settled counts and the target to screen readers", async ({
	page,
}) => {
	const said = (text: string) =>
		shell(page).getByRole("status").filter({ hasText: text });
	await field(page).fill("deck");
	await expect(said("0 of 14 issues in North span")).toBeAttached();
	await pick(page, "Places");
	await expect(said("Search covers places")).toBeAttached();
	await page.keyboard.type("deck");
	await expect(said("2 places match “deck”")).toBeAttached();
	await pick(page, "Project");
	await expect(said("Search covers Bridge Renewal Project")).toBeAttached();
	await page.keyboard.type("dekc");
	await expect(said("No results in Bridge Renewal Project")).toBeAttached();
	await expect(
		shell(page).getByText("Nothing in this project matches “dekc”."),
	).toBeVisible();
});

test.describe("on a narrow touch screen", () => {
	test.use({ viewport: { width: 390, height: 760 }, hasTouch: true });

	test("Escape from project controls restores the collapsed Places toggle", async ({
		page,
	}) => {
		const toggle = button(shell(page), "Places: North span");
		await toggle.focus();
		await page.keyboard.press("ControlOrMeta+k");
		await button(shell(page), "Back to table").focus();
		await page.keyboard.press("Escape");
		await expect(toggle).toBeFocused();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
	});

	test("Places can collapse with a query and reopens on the next edit", async ({
		page,
	}) => {
		const toggle = button(shell(page), "Places: North span");
		await toggle.tap();
		await field(page).fill("deck");
		await toggle.tap();
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(field(page)).toHaveValue("deck");
		await field(page).fill("pier");
		await expect(toggle).toHaveAttribute("aria-expanded", "true");
		await expect(places(page)).toHaveCount(2);
	});

	test("the target stays in sight and the picker is a sheet", async ({
		page,
	}) => {
		await expect(picker(page)).toBeInViewport({ ratio: 1 });
		await expect(field(page)).toBeInViewport({ ratio: 1 });

		// The tree is behind its title until it is wanted.
		const toggle = button(shell(page), "Places: North span");
		await expect(toggle).toHaveAttribute("aria-expanded", "false");
		await expect(tree(page)).toHaveCount(0);

		await picker(page).tap();
		const sheet = page.getByRole("dialog", { name: "Search in" });
		await expect(sheet).toBeVisible();
		await expect(sheet.getByRole("menuitemradio")).toHaveCount(3);
		// Slides up to rest on the bottom edge, as wide as the screen.
		await expect
			.poll(async () => {
				const box = await sheet.boundingBox();
				return box && [box.width, Math.round(box.y + box.height)];
			})
			.toEqual([390, 760]);
		await button(sheet, "Cancel").tap();
		await expect(sheet).toHaveCount(0);
		await expectTarget(page, "Issues");

		await picker(page).tap();
		await sheet.getByRole("menuitemradio", { name: /^Places/ }).tap();
		await expect(sheet).toHaveCount(0);
		await expectTarget(page, "Places");
		await field(page).fill("deck");
		await expect(places(page)).toHaveCount(2);
		await places(page).last().tap();
		await expectCount(page, "issues", "3 of 6 issues in South span / Deck");
		await expect(toggle).toHaveCount(0);
		await expect(
			button(shell(page), "Places: South span / Deck"),
		).toBeVisible();

		// A tap in the issues makes them the target again.
		await title(page, "Issue results").tap();
		await expectTarget(page, "Issues");
		await expect(field(page)).toHaveValue("");

		// The project, with a preview that comes into view.
		await picker(page).tap();
		await sheet.getByRole("menuitemradio", { name: /^Project/ }).tap();
		await field(page).fill("deck");
		await projectRow(page, /I-124/).tap();
		await expect(preview(page)).toBeInViewport();
		await expect(picker(page)).toHaveAccessibleName("Search in: Project");

		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - innerWidth,
		);
		expect(overflow).toBeLessThanOrEqual(0);
	});
});

for (const mode of ["light", "dark", "forced"] as const) {
	test(`every state passes axe: ${mode}`, async ({ page }, testInfo) => {
		test.slow();
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		await page.reload();
		await expectCount(page, "issues", startCount);
		const check = async (name: string) => {
			await page.waitForTimeout(400); // Lets fades finish.
			await page.screenshot({
				path: `${testInfo.config.rootDir}/../node_modules/.tmp/shots/${mode}-contextual-${name}.png`,
			});
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect
				.soft(
					violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`),
					name,
				)
				.toEqual([]);
		};
		await field(page).fill("deck");
		await check("hidden");
		await picker(page).click();
		await check("picker");
		await page.getByRole("menuitemradio", { name: /^Places/ }).click();
		await page.keyboard.type("deck");
		await check("places");
		await page.keyboard.press("ControlOrMeta+k");
		await page.keyboard.type("miss");
		await openOnly(shell(page)).check();
		await projectRow(page, /I-130/).click();
		await check("project");
		await button(shell(page), "Show 2 in table").click();
		await check("applied");
		await button(results(page), "Filter (1)").click();
		await page.getByRole("tab", { name: "Assigned to" }).click();
		await accountBox(page).fill("jane doe");
		await check("filter");
		await pickAccount(page, "jane doe");
		await button(results(page), "Filter (2)").click();
		const columns = page.getByRole("dialog", { name: "Filter issues" });
		await columns.getByRole("tab", { name: "Columns" }).click();
		await columns.getByRole("checkbox", { name: "Status" }).uncheck();
		await check("columns");
		await page.keyboard.press("Escape");
		await expect(columns).toHaveCount(0);
		await page.setViewportSize({ width: 390, height: 760 });
		await picker(page).click();
		await check("sheet");
	});
}
