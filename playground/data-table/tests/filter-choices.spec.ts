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
	"11. How tall is the table?",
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
	await expect(page.getByRole("heading", { level: 2 })).toHaveText([
		...questions,
		"All the current choices together",
	]);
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

test("the last table has every A choice and all seven columns", async ({
	page,
}) => {
	const together = example(page, /^Every A choice$/);
	await expect(together.getByRole("columnheader")).toHaveText([
		/^ID/,
		/^Title/,
		/^Status/,
		/^Assigned to/,
		/^Open date/,
		/^Users affected/,
		/^High priority/,
	]);
	await count(together, "30 of 30 issues");
	// Search starts the line; the count and Filter end it. The count says
	// "issues", so the Issues title is only for screen readers.
	await expect(together.getByRole("heading", { name: "Issues" })).toHaveClass(
		/visuallyHidden/,
	);
	const [search, countBox, filter, table] = await Promise.all([
		together
			.getByRole("searchbox", { name: "Search ID or title" })
			.boundingBox(),
		together.getByRole("status").first().boundingBox(),
		together
			.getByRole("button", { name: /^Filter/ })
			.first()
			.boundingBox(),
		together.getByRole("table").boundingBox(),
	]);
	// The input starts after the field's search icon.
	expect((search?.x ?? 0) - (table?.x ?? 0)).toBeLessThan(40);
	expect(countBox?.x).toBeGreaterThan((search?.x ?? 0) + (search?.width ?? 0));
	expect(filter?.x).toBeGreaterThan(
		(countBox?.x ?? 0) + (countBox?.width ?? 0),
	);
	expect(
		Math.abs(
			(filter?.x ?? 0) +
				(filter?.width ?? 0) -
				(table?.x ?? 0) -
				(table?.width ?? 0),
		),
	).toBeLessThan(2);
	await expect(
		together.getByRole("columnheader", { name: /^Status/ }).getByRole("button"),
	).not.toHaveCount(0);
});

test("the page has no axe violations", async ({ page }) => {
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations).toEqual([]);
});

test("the page fits 320px", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 720 });
	// Polls: 11 C measures its width after a resize, and turns its sideways scroll back on a frame later.
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					document.documentElement.scrollWidth -
					document.documentElement.clientWidth,
			),
		)
		.toBeLessThanOrEqual(0);
});

/** In the open Filter popover: searches for an account, then presses Enter. */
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

/** Escape closes an open account list first, and the popover only after. */
async function closeList(page: Page) {
	const expanded = dialog(page).locator("[aria-expanded=true][role=combobox]");
	if (await expanded.count()) {
		await page.keyboard.press("Escape");
		await expect(expanded).toHaveCount(0);
	}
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
		await dialog(page).getByRole("tab", { name: "Assigned to" }).focus();
		await page.keyboard.press("Enter");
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

test.describe("4. When changes take effect", () => {
	test("A: the table changes as you tick", async ({ page }) => {
		const ex = example(page, /^A\. Immediately/);
		await ex.getByRole("button", { name: "Filter", exact: true }).click();
		await dialog(page).getByRole("checkbox", { name: "Open" }).click();
		await expect(dialog(page).getByText("17 of 30 issues")).toBeVisible();
		await pickAccount(page, "jane.doe");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});

	test("B: nothing changes until Apply, and Escape drops the changes", async ({
		page,
	}) => {
		const ex = example(page, /^B\. On Apply/);
		await ex.getByRole("button", { name: "Filter", exact: true }).focus();
		await page.keyboard.press("Enter");
		await dialog(page).getByRole("checkbox", { name: "Open" }).focus();
		await page.keyboard.press("Space");
		await pickAccount(page, "jane.doe");
		// The draft keeps both, across the tabs.
		await showFilterByTab(page);
		await expect(
			dialog(page).getByRole("checkbox", { name: "Open" }),
		).toBeChecked();
		await closeList(page);
		await expect(dialog(page)).toBeVisible();
		await count(ex, "30 of 30 issues");
		// The popover says what Apply would give, and that it is not applied yet.
		await expect(dialog(page).getByRole("status")).toHaveText(
			"Would show 4 of 30 issues. Not applied yet.",
		);
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toHaveCount(0);
		await count(ex, "30 of 30 issues");
		await expect(
			ex.getByRole("list", { name: "Filters that are on" }),
		).toHaveCount(0);

		await ex.getByRole("button", { name: "Filter", exact: true }).click();
		await dialog(page).getByRole("checkbox", { name: "Open" }).focus();
		await page.keyboard.press("Space");
		await pickAccount(page, "jane.doe");
		await closeList(page);
		await dialog(page).getByRole("button", { name: "Apply" }).focus();
		await page.keyboard.press("Enter");
		await expect(dialog(page)).toHaveCount(0);
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});
});

test.describe("5. How the filters that are on are shown", () => {
	const chips = (ex: Locator) =>
		ex.getByRole("list", { name: "Filters that are on" });

	const a = /^A\. One editable chip for each field/;
	const b = /^B\. One chip for each chosen value/;

	/** The task: also show the issues in review. */
	async function tickInReview(ex: Locator, page: Page) {
		await ex.getByRole("button", { name: "Status: Open", exact: true }).click();
		await dialog(page).getByRole("checkbox", { name: "In review" }).click();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toHaveCount(0);
	}

	test("both start with Open and Jane Doe", async ({ page }) => {
		for (const title of [a, b]) {
			const ex = example(page, title);
			await expect(chips(ex).getByRole("listitem")).toHaveText([
				/^Status: OpenRemove$/,
				/^Assigned to: Jane Doe \(jane\.doe\)/,
			]);
			await count(ex, "4 of 30 issues");
		}
	});

	test("A: ticking In review gives one chip for the field", async ({
		page,
	}) => {
		const ex = example(page, a);
		await tickInReview(ex, page);
		await count(ex, "5 of 30 issues");
		await expect(chips(ex).getByRole("listitem")).toHaveText([
			/^Status: Open or In review/,
			/^Assigned to: Jane Doe \(jane\.doe\)/,
		]);
	});

	test("B: ticking In review gives a chip for each value", async ({ page }) => {
		const ex = example(page, b);
		await tickInReview(ex, page);
		await count(ex, "5 of 30 issues");
		await expect(chips(ex).getByRole("listitem")).toHaveText([
			/^Status: Open/,
			/^Status: In review/,
			/^Assigned to: Jane Doe \(jane\.doe\)/,
		]);
	});

	test("B: remove the In review chip, by keyboard", async ({ page }) => {
		const ex = example(page, b);
		await tickInReview(ex, page);
		await ex
			.getByRole("button", { name: "Remove Status: In review", exact: true })
			.focus();
		await page.keyboard.press("Enter");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
		await expect(chips(ex).getByRole("listitem")).toHaveText([
			/^Status: Open/,
			/^Assigned to: Jane Doe \(jane\.doe\)/,
		]);
	});

	test("B: clearing removes every chip", async ({ page }) => {
		const ex = example(page, b);
		await tickInReview(ex, page);
		await ex.getByRole("button", { name: "Clear filters" }).click();
		await count(ex, "30 of 30 issues");
		await expect(chips(ex)).toHaveCount(0);
	});
});

test.describe("6. How values are combined", () => {
	test("describes both options, with no example", async ({ page }) => {
		await expect(
			page.getByRole("heading", { name: /^A\. Any value in a field/ }),
		).toBeVisible();
		await expect(
			page.getByRole("heading", { name: /^B\. People choose AND or OR/ }),
		).toBeVisible();
	});
});

test.describe("7. How people choose dates", () => {
	const a = /^A\. Presets and a custom range/;
	const b = /^B\. A custom range only/;
	const janeLastMonth = ["I-101", "I-102"];

	test("both start with Open and Jane Doe", async ({ page }) => {
		for (const title of [a, b]) {
			await count(example(page, title), "4 of 30 issues");
		}
	});

	test("A: the last 30 days is a preset", async ({ page }) => {
		const ex = example(page, a);
		await ex.getByRole("button", { name: "Filter (2)", exact: true }).click();
		await dialog(page).getByRole("radio", { name: "Last 30 days" }).click();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toHaveCount(0);
		await count(ex, "2 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeLastMonth);
	});

	test("B: the same range takes two dates", async ({ page }) => {
		const ex = example(page, b);
		await ex.getByRole("button", { name: "Filter (2)", exact: true }).click();
		await expect(
			dialog(page).getByRole("radio", { name: "Last 30 days" }),
		).toHaveCount(0);
		await dialog(page).getByLabel("From").fill("2026-11-17");
		await dialog(page).getByLabel("To", { exact: true }).fill("2026-12-17");
		await page.keyboard.press("Escape");
		await count(ex, "2 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeLastMonth);
	});
});

test.describe("8. How people filter by high priority", () => {
	const a = /^A\. Any, Yes or No/;
	const b = /^B\. A High priority only checkbox/;
	const janeHigh = ["I-101", "I-104"];

	test("both start with Open and Jane Doe", async ({ page }) => {
		for (const title of [a, b]) {
			await count(example(page, title), "4 of 30 issues");
		}
	});

	test("A: Yes", async ({ page }) => {
		const ex = example(page, a);
		await ex.getByRole("button", { name: "Filter (2)", exact: true }).click();
		await dialog(page).getByRole("radio", { name: "Yes" }).click();
		await page.keyboard.press("Escape");
		await expect(dialog(page)).toHaveCount(0);
		await count(ex, "2 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeHigh);
	});

	test("B: the checkbox", async ({ page }) => {
		const ex = example(page, b);
		await ex.getByRole("button", { name: "Filter (2)", exact: true }).click();
		await expect(dialog(page).getByRole("radio", { name: "Yes" })).toHaveCount(
			0,
		);
		await dialog(page)
			.getByRole("checkbox", { name: "High priority only" })
			.check();
		await page.keyboard.press("Escape");
		await count(ex, "2 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeHigh);
	});
});

test.describe("9. What happens when nothing matches", () => {
	test("A keeps the headers, B replaces the table", async ({ page }) => {
		const first = example(page, /^A\. Keep the headers/);
		const second = example(page, /^B\. Replace the table/);
		await count(first, "0 of 30 issues");
		await count(second, "0 of 30 issues");
		// Jane Doe's filters are still on, with one more that empties the result.
		for (const ex of [first, second]) {
			await expect(
				ex.getByRole("button", { name: /^Assigned to: Jane Doe/ }),
			).toBeVisible();
			await expect(
				ex.getByRole("button", { name: /^Status: Open/ }),
			).toBeVisible();
		}
		await expect(first.getByRole("columnheader")).toHaveCount(4);
		await expect(second.getByRole("columnheader")).toHaveCount(0);
		await expect(second.getByText(/^No issues match/)).toBeVisible();
		await first.getByRole("button", { name: "Clear filters" }).first().click();
		await second.getByRole("button", { name: "Clear filters" }).first().click();
		await count(first, "30 of 30 issues");
		await count(second, "30 of 30 issues");
	});
});

test.describe("10. What happens when a filtered column is hidden", () => {
	test("A keeps the filter, B removes it", async ({ page }) => {
		const first = example(page, /^A\. Keep the filter and its chip/);
		const second = example(page, /^B\. Remove the filter/);
		await count(first, "4 of 30 issues");
		await count(second, "4 of 30 issues");
		await first
			.getByRole("checkbox", { name: "Hide the Assigned to column" })
			.check();
		await second
			.getByRole("checkbox", { name: "Hide the Assigned to column" })
			.check();
		await expect(
			first.getByRole("columnheader", { name: /Assigned to/ }),
		).toHaveCount(0);
		await count(first, "4 of 30 issues");
		await expect(
			first.getByRole("button", { name: /^Assigned to: Jane Doe/ }),
		).toBeVisible();
		// Only the Assigned to filter goes. Open stays.
		await count(second, "17 of 30 issues");
		await expect(
			second.getByRole("button", { name: /^Assigned to:/ }),
		).toHaveCount(0);
		await expect(
			second.getByRole("button", { name: /^Status: Open/ }),
		).toBeVisible();
	});
});

test.describe("11. How tall the table is", () => {
	/** The box that scrolls the table, if there is one. */
	const scroller = (scope: Locator) =>
		scope.getByRole("group", { name: "Issues", exact: true });

	test("A on a short window stops at 80% of its height", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const box = scroller(example(page, /^A\. Stop at 10 rows/));
		await expect(box).toBeVisible();
		const height = await box.evaluate((el) => el.clientHeight);
		expect(height).toBeLessThanOrEqual(320);
		expect(height).toBeGreaterThan(260);
	});

	test("A stops at 10 rows, scrolls inside, and keeps the headers in sight", async ({
		page,
	}) => {
		// Tall enough that 10 rows fit in 80% of the window.
		await page.setViewportSize({ width: 1280, height: 2000 });
		const a = example(page, /^A\. Stop at 10 rows/);
		const box = scroller(a);
		await expect(box).toBeVisible();
		const rows = box.locator("tbody tr");
		const [boxBottom, row10Bottom] = await Promise.all([
			box.evaluate((el) => el.getBoundingClientRect().bottom),
			rows.nth(9).evaluate((el) => el.getBoundingClientRect().bottom),
		]);
		expect(Math.abs(boxBottom - row10Bottom)).toBeLessThan(2);

		// By keyboard: the box takes focus, and End scrolls it to the last row.
		await box.focus();
		await page.keyboard.press("End");
		await expect
			.poll(() =>
				box.evaluate((el) => el.scrollTop + el.clientHeight - el.scrollHeight),
			)
			.toBeGreaterThan(-2);
		const [boxTop, headerTop] = await Promise.all([
			box.evaluate((el) => el.getBoundingClientRect().top),
			box
				.locator("thead th")
				.first()
				.evaluate((el) => el.getBoundingClientRect().top),
		]);
		expect(Math.abs(boxTop - headerTop)).toBeLessThan(2);
	});

	test("A grows again when the Jane Doe task leaves 4 rows", async ({
		page,
	}) => {
		const a = example(page, /^A\. Stop at 10 rows/);
		await a.getByRole("button", { name: "Filter", exact: true }).click();
		await dialog(page).getByRole("checkbox", { name: "Open" }).click();
		await pickAccount(page, "jane.doe");
		await closeList(page);
		await page.keyboard.press("Escape");
		await count(a, "4 of 30 issues");
		expect(await rowIds(a)).toEqual(janeOpen);
		// All rows fit, but the filtered headers can still need sideways scrolling.
		const box = a.getByRole("table").locator("..");
		await expect
			.poll(() => box.evaluate((el) => el.scrollHeight - el.clientHeight))
			.toBe(0);
		if (await box.evaluate((el) => el.scrollWidth > el.clientWidth)) {
			await expect(scroller(a)).toHaveAttribute("tabindex", "0");
		} else {
			await expect(scroller(a)).toHaveCount(0);
		}
	});

	test("B grows with the rows", async ({ page }) => {
		const b = example(page, /^B\. Grow with the rows/);
		await expect(b.locator("tbody tr")).toHaveCount(30);
		await expect(scroller(b)).toHaveCount(0);
	});

	/** Scrolls the page until row 20 is at the top, then gives the header's top. */
	async function headerTopAfterScroll(scope: Locator) {
		await scope
			.locator("tbody tr")
			.nth(19)
			.evaluate((el) => el.scrollIntoView({ block: "start" }));
		return scope
			.locator("thead th")
			.first()
			.evaluate((el) => el.getBoundingClientRect().top);
	}

	test("C grows, and its headers stick to the top of the window", async ({
		page,
	}) => {
		const c = example(page, /^C\. Grow, with the headers stuck/);
		await expect(c.locator("tbody tr")).toHaveCount(30);
		await expect(scroller(c)).toHaveCount(0);
		expect(Math.abs(await headerTopAfterScroll(c))).toBeLessThan(2);
	});

	test("B's headers scroll away with the page", async ({ page }) => {
		const b = example(page, /^B\. Grow with the rows/);
		expect(await headerTopAfterScroll(b)).toBeLessThan(-100);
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
		await dialog(page).getByRole("tab", { name: "Assigned to" }).focus();
		await page.keyboard.press("Enter");
		await dialog(page).getByRole("combobox", { name: "Account" }).focus();
		await page.keyboard.type("jane.doe", { delay: 30 });
		await page.keyboard.press("Enter");
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await count(ex, "4 of 30 issues");
		expect(await rowIds(ex)).toEqual(janeOpen);
	});
});
