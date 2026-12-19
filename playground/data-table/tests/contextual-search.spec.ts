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
const tick = (scope: Scope, name: string) =>
	scope.getByRole("checkbox", { name, exact: true });
/** The quick filter, which is a switch here. */
const openOnly = (scope: Scope) =>
	scope.getByRole("switch", { name: "Open only", exact: true });
const title = (page: Page, name: string) =>
	shell(page).getByRole("heading", { level: 2, name, exact: true });

const tree = (page: Page) => shell(page).getByRole("list", { name: /^Places/ });
const places = (page: Page) => tree(page).getByRole("button");
const place = (page: Page, name: RegExp) =>
	tree(page).getByRole("button", { name });
const results = (page: Page) => shell(page).locator("[data-section=clashes]");
const rowIds = (page: Page) =>
	shell(page).locator("tbody th").allTextContents();
const projectRow = (page: Page, name: RegExp) =>
	shell(page).locator("[data-key]").filter({ hasText: name });
const preview = (page: Page) =>
	shell(page).getByRole("region", { name: /^C-|Deck|\.pdf|\.dgn/ });

type Target = "Clashes" | "Places" | "Project";

const expectTarget = (page: Page, target: Target) =>
	expect(picker(page)).toHaveAccessibleName(`Search in: ${target}`);
/** The count on screen, which follows every letter. */
const expectCount = (
	page: Page,
	which: "clashes" | "places" | "project",
	text: string,
) => expect(shell(page).locator(`[data-count=${which}]`)).toHaveText(text);

const startCount = "3 of 8 clashes in North span";
const startRows = ["C-101", "C-104", "C-107"];

/** Everything that decides what the table shows. */
async function expectTable(
	page: Page,
	table: { count: string; rows: string[]; search?: string; openOnly?: boolean },
) {
	await expectCount(page, "clashes", table.count);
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
	await expectCount(page, "clashes", startCount);
	await page.evaluate(() => document.fonts.ready);
});

test("opens on a working example that searches clashes", async ({ page }) => {
	await expectTarget(page, "Clashes");
	await expectTable(page, { count: startCount, rows: startRows });
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);
	await expect(field(page)).toHaveAccessibleName(
		"Search clashes in North span",
	);
	// The page takes no focus for itself.
	await expect(field(page)).not.toBeFocused();
	await expect(
		page.getByRole("link", { name: "Search dialog", exact: true }),
	).toHaveAttribute("href", "#/search");
});

test("“deck” finds 0 open clashes, 2 places and 4 project results", async ({
	page,
}) => {
	await field(page).fill("deck");
	const empty = { count: "0 of 8 clashes in North span", rows: [] };
	await expectTable(page, { ...empty, search: "deck" });
	await expect(
		results(page).getByText("No clashes match “deck” with Status: Open."),
	).toBeVisible();

	await pick(page, "Places");
	await expect(field(page)).toHaveValue("");
	await field(page).fill("deck");
	await expectCount(page, "places", "2 places match “deck”");
	await expect(places(page)).toHaveCount(2);
	await expect(places(page).first()).toHaveAccessibleName(
		/^Deck\s+in Riverside bridge \/ North span\s*, 0 of 4 clashes match$/,
	);
	await expectTable(page, { ...empty, search: "deck" });

	await pick(page, "Project");
	await expect(field(page)).toHaveValue("");
	await field(page).fill("deck");
	await expectCount(page, "project", "4 results in Bridge Renewal Project");
	await expect(shell(page).locator("[data-key]")).toHaveCount(4);
	await expect(shell(page).locator("[data-table-summary]")).toHaveText(
		"Your table is unchanged: 0 of 8 clashes in North span, search “deck”",
	);

	// Looking at a clash says why the table doesn't have it.
	const row = projectRow(page, /C-102/);
	await row.click();
	await expect(row).toHaveAttribute("aria-expanded", "true");
	await expect(preview(page)).toContainText("Hidden by Status: Open");
	await expect(preview(page)).toContainText("This clash has Status: Resolved.");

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
	await expectCount(page, "project", "4 results in Bridge Renewal Project");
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

	await shell(page).locator("[data-count=clashes]").click();
	await expectTarget(page, "Clashes");
	await expect(field(page)).not.toBeFocused();

	await place(page, /^Riverside bridge/).hover();
	await expectTarget(page, "Clashes");

	// Tab from the field goes into the tree, then on to the clashes.
	await field(page).focus();
	await expectTarget(page, "Clashes");
	await page.keyboard.press("Tab");
	await expect(place(page, /^Riverside bridge/)).toBeFocused();
	await expectTarget(page, "Places");
	await openOnly(results(page)).focus();
	await expectTarget(page, "Clashes");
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
	await expectTarget(page, "Clashes");
	await expect(name).toBeFocused();
	await expectTable(page, { count: startCount, rows: startRows });
});

test("each target keeps its own words", async ({ page }) => {
	await field(page).fill("cable");
	const cable = {
		count: "1 of 8 clashes in North span",
		rows: ["C-104"],
		search: "cable",
	};
	await expectTable(page, cable);

	await pick(page, "Places");
	await expect(field(page)).toHaveValue("");
	// Typing keeps the target, whatever the lists do.
	await page.keyboard.type("pier");
	await expectTarget(page, "Places");
	await expect(places(page)).toHaveCount(2);
	await expectTable(page, cable);

	// By pointer.
	await title(page, "Clash results").click();
	await expectTarget(page, "Clashes");
	await expect(field(page)).toHaveValue("cable");
	await expect(places(page)).toHaveCount(2);

	// By keyboard.
	await places(page).first().focus();
	await expectTarget(page, "Places");
	await expect(field(page)).toHaveValue("pier");
	await expectTable(page, cable);

	await pick(page, "Project");
	await expect(field(page)).toHaveValue("");
	await page.keyboard.type("bearing");
	await pick(page, "Clashes");
	await expect(field(page)).toHaveValue("cable");
	await expectTable(page, cable);
	await pick(page, "Places");
	await expect(field(page)).toHaveValue("pier");
	await pick(page, "Project");
	await expect(field(page)).toHaveValue("bearing");
});

test("picking a place changes the place and keeps the rest", async ({
	page,
}) => {
	await field(page).fill("drain");
	await page.getByRole("combobox", { name: /Sort by/ }).click();
	await page.getByRole("option", { name: "Sort: Element pair" }).click();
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
		count: "1 of 8 clashes in North span",
		rows: ["C-101"],
		search: "drain",
	});

	await places(page).first().click();
	await expectTable(page, {
		count: "0 of 2 clashes in North span / Pier 3",
		rows: [],
		search: "drain",
	});
	await expect(places(page).first()).toHaveAttribute("aria-current", "true");
	await expectTarget(page, "Places");
	await expect(field(page)).toHaveValue("pier");
	await expect(page.getByRole("combobox", { name: /Sort by/ })).toHaveText(
		"Sort: Element pair",
	);

	// One filter hides the clash, so that one is offered, and nothing else goes.
	await button(results(page), "Remove Status · 1 result").click();
	await expectTable(page, {
		count: "1 of 2 clashes in North span / Pier 3",
		rows: ["C-106"],
		search: "drain",
		openOnly: false,
	});
	await expect(title(page, "Clash results")).toBeFocused();
});

test("a search inside a filter only narrows that filter's options", async ({
	page,
}) => {
	await button(results(page), "Filter (1)").click();
	const popover = page.getByRole("dialog", { name: "Filter clashes" });
	await popover.getByRole("tab", { name: "Assigned to" }).click();
	const names = popover.getByRole("group", { name: "Assigned to" });
	await expect(names.getByRole("checkbox")).toHaveCount(5);
	await names.getByRole("searchbox", { name: "Search names" }).fill("jan");
	await expect(names.getByRole("checkbox")).toHaveCount(2);
	// The table's search, rows and target are as they were.
	await expect(field(page)).toHaveValue("");
	expect(await rowIds(page)).toEqual(startRows);

	// The shortcuts leave a text box in a popover alone.
	await page.keyboard.press("ControlOrMeta+k");
	await expect(popover).toBeVisible();
	expect(await pressFind(page)).toBe(true);

	await tick(names, "Jane Doe").click();
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);
	await expectTarget(page, "Clashes");
	await expectTable(page, {
		count: "2 of 8 clashes in North span",
		rows: ["C-101", "C-104"],
	});

	// The same control from the column header and from the chip.
	await button(results(page), "Filter assigned to").click();
	const header = page.getByRole("dialog", { name: "Assigned to filter" });
	await expect(
		header.getByRole("searchbox", { name: "Search names" }),
	).toBeVisible();
	await page.keyboard.press("Escape");

	// Clearing filters keeps the place and the search.
	await field(page).fill("pier");
	await button(results(page), "Clear filters").click();
	await expectTable(page, {
		count: "1 of 8 clashes in North span",
		rows: ["C-104"],
		search: "pier",
		openOnly: false,
	});
});

test("words go to the project only when asked", async ({ page }) => {
	await field(page).fill("deck");
	await button(results(page), "Search this project · 4 results").click();
	await expectTarget(page, "Project");
	await expect(field(page)).toHaveValue("deck");
	await expect(field(page)).toBeFocused();
	await expectCount(page, "project", "4 results in Bridge Renewal Project");

	// From the picker, for words that do find clashes here.
	await pick(page, "Clashes");
	await field(page).fill("drain");
	await picker(page).click();
	await page
		.getByRole("menuitem", { name: "Search this project for “drain”" })
		.click();
	await expectTarget(page, "Project");
	await expect(field(page)).toHaveValue("drain");
	await expectCount(page, "project", "6 results in Bridge Renewal Project");

	// The table still has its own search.
	await button(shell(page), "Back to table").click();
	await expect(title(page, "Clash results")).toBeFocused();
	await expectTarget(page, "Clashes");
	await expectTable(page, {
		count: "1 of 8 clashes in North span",
		rows: ["C-101"],
		search: "drain",
	});
});

test("shows project clashes in the table once, with a way back", async ({
	page,
}) => {
	await page.getByRole("combobox", { name: /Sort by/ }).click();
	await page.getByRole("option", { name: "Sort: Assigned to" }).click();
	await button(results(page), "List").click();

	await page.keyboard.press("ControlOrMeta+k");
	await expectTarget(page, "Project");
	await expect(field(page)).toBeFocused();
	await page.keyboard.type("drain");
	await expectCount(page, "project", "6 results in Bridge Renewal Project");
	await openOnly(shell(page)).check();
	await expectCount(page, "project", "5 results in Bridge Renewal Project");

	// What the button will do, before it is pressed.
	const summary = shell(page).getByRole("region", {
		name: "Show 2 clashes in the table",
	});
	await expect(summary).toContainText(
		"C-101, C-201. The table would show 2 of 14 clashes in Riverside bridge.",
	);
	const lines = summary.locator("dl > div");
	await expect(lines).toHaveText([
		"Placefrom North span to Riverside bridge",
		"Searchfrom None to drain",
		"StatusOpen (no change)",
	]);
	await expect(shell(page).locator("[data-table-summary]")).toHaveText(
		`Your table is unchanged: ${startCount}`,
	);

	await button(summary, "Show 2 in table").click();
	await expect(title(page, "Clash results")).toBeFocused();
	await expectTarget(page, "Clashes");
	await expect(field(page)).toHaveValue("drain");
	await expectCount(page, "clashes", "2 of 14 clashes in Riverside bridge");
	const list = results(page).getByRole("list", { name: "Clash results" });
	await expect(list.getByRole("listitem")).toHaveText([/^C-101/, /^C-201/]);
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
		"Showing 2 of 14 clashes in Riverside bridge. Place and search changed. Your sort and layout stayed the same.",
	);
	await button(notice, "Undo").click();
	await expect(notice).toHaveCount(0);
	await expect(title(page, "Clash results")).toBeFocused();
	await expectCount(page, "clashes", startCount);
	await expect(list.getByRole("listitem")).toHaveText([
		/^C-101/,
		/^C-104/,
		/^C-107/,
	]);
	await expect(field(page)).toHaveValue("");
	await expect(openOnly(results(page))).toBeChecked();
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);

	// The draft is still there.
	await page.keyboard.press("ControlOrMeta+k");
	await expect(field(page)).toHaveValue("drain");
	await expect(openOnly(shell(page))).toBeChecked();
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
		count: "2 of 4 clashes in North span / Deck",
		rows: ["C-101", "C-107"],
	});
	const notice = results(page)
		.getByRole("status")
		.filter({ hasText: "Showing" });
	await expect(notice).toContainText("Place changed.");
	await openOnly(results(page)).uncheck();
	await expect(notice).toHaveCount(0);
	await expectCount(page, "clashes", "4 of 4 clashes in North span / Deck");
});

test("every button's count is what pressing it shows", async ({ page }) => {
	// The project's own ticks count towards an offer to search it.
	await pick(page, "Project");
	await page.keyboard.type("drain");
	await openOnly(shell(page)).check();
	await expectCount(page, "project", "5 results in Bridge Renewal Project");
	await button(shell(page), "Back to table").click();
	await field(page).fill("deck");
	await button(results(page), "Search this project · 3 results").click();
	await expect(field(page)).toHaveValue("deck");
	await expectCount(page, "project", "3 results in Bridge Renewal Project");
	await button(shell(page), "Back to table").click();

	// Janet Dorsey has no open clash here, so clearing the search alone shows none.
	await field(page).fill("");
	await button(results(page), "Filter (1)").click();
	const popover = page.getByRole("dialog", { name: "Filter clashes" });
	await popover.getByRole("tab", { name: "Assigned to" }).click();
	await tick(popover, "Janet Dorsey").click();
	await page.keyboard.press("Escape");
	await expect(popover).toHaveCount(0);
	await field(page).fill("parapet");
	await expectCount(page, "clashes", "0 of 8 clashes in North span");
	await expect(
		results(page).getByRole("button", { name: /^Clear search · / }),
	).toHaveCount(0);
	await button(results(page), "Clear search and filters · 8 results").click();
	await expect(title(page, "Clash results")).toBeFocused();
	await expectTable(page, {
		count: "8 of 8 clashes in North span",
		rows: [
			"C-101",
			"C-102",
			"C-103",
			"C-104",
			"C-105",
			"C-106",
			"C-107",
			"C-108",
		],
		openOnly: false,
	});
	await expect(place(page, /^North span/)).toHaveAttribute(
		"aria-current",
		"true",
	);
});

test("a clash that two things hide is shown in one step", async ({ page }) => {
	await pick(page, "Project");
	await page.keyboard.type("parapet");
	// C-203 is resolved and in South span: the table has Open only in North span.
	await projectRow(page, /C-203/).click();
	await expect(preview(page)).toContainText("Hidden by 2 things");
	await expect(preview(page)).toContainText(
		"Your table shows North span. This clash has Status: Resolved.",
	);
	await expect(preview(page)).toContainText(
		"Change place from North span to South span / Deck",
	);
	await expect(preview(page)).toContainText("Remove Status: Open");
	await button(preview(page), "Show it in the table · 3 results").click();
	await expectTable(page, {
		count: "3 of 3 clashes in South span / Deck",
		rows: ["C-201", "C-202", "C-203"],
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
	await projectRow(page, /C-102/).click();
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
	await expectTarget(page, "Clashes");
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
	await expect(said("0 of 8 clashes in North span")).toBeAttached();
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
		await expectTarget(page, "Clashes");

		await picker(page).tap();
		await sheet.getByRole("menuitemradio", { name: /^Places/ }).tap();
		await expect(sheet).toHaveCount(0);
		await expectTarget(page, "Places");
		await field(page).fill("deck");
		await expect(places(page)).toHaveCount(2);
		await places(page).last().tap();
		await expectCount(page, "clashes", "1 of 3 clashes in South span / Deck");
		await expect(toggle).toHaveCount(0);
		await expect(
			button(shell(page), "Places: South span / Deck"),
		).toBeVisible();

		// A tap in the clashes makes them the target again.
		await title(page, "Clash results").tap();
		await expectTarget(page, "Clashes");
		await expect(field(page)).toHaveValue("");

		// The project, with a preview that comes into view.
		await picker(page).tap();
		await sheet.getByRole("menuitemradio", { name: /^Project/ }).tap();
		await field(page).fill("deck");
		await projectRow(page, /C-102/).tap();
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
		await expectCount(page, "clashes", startCount);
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
		await page.keyboard.type("drain");
		await openOnly(shell(page)).check();
		await projectRow(page, /C-201/).click();
		await check("project");
		await button(shell(page), "Show 2 in table").click();
		await check("applied");
		await button(results(page), "Filter (1)").click();
		await page.getByRole("tab", { name: "Assigned to" }).click();
		await page.getByRole("searchbox", { name: "Search names" }).fill("x");
		await check("filter");
		await page.keyboard.press("Escape");
		await page.setViewportSize({ width: 390, height: 760 });
		await picker(page).click();
		await check("sheet");
	});
}
