/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Page } from "@playwright/test";

const sections = [
	{
		name: "Data tables",
		pages: [
			{ hash: "#/", link: "Start", heading: "Data table: before and after" },
			{ hash: "#/sorting", link: "Sorting", heading: "Sorting" },
			{ hash: "#/selection", link: "Selection", heading: "Selection" },
			{ hash: "#/indent", link: "Indent", heading: "Indent" },
			{ hash: "#/table", link: "Full table", heading: "Full table" },
		],
	},
	{
		name: "Filters",
		pages: [
			{
				hash: "#/filters",
				link: "Discovery",
				heading: "Filters: what we found",
			},
			{ hash: "#/filters/bar", link: "Filter bar", heading: "Filter bar" },
			{
				hash: "#/filters/layouts",
				link: "Cards and list",
				heading: "Cards and list",
			},
			{
				hash: "#/filters/choices",
				link: "Choices",
				heading: "Filter choices",
			},
			{
				hash: "#/filters/ask",
				link: "Ask for filters",
				heading: "Ask for filters",
			},
		],
	},
	{
		name: "Search",
		pages: [
			{ hash: "#/search", link: "Search dialog", heading: "Search dialog" },
			{ hash: "#/search/choices", link: "Choices", heading: "Search choices" },
		],
	},
	{
		name: "Contextual search",
		pages: [
			{
				hash: "#/contextual-search",
				link: "Contextual search",
				heading: "Contextual search",
			},
		],
	},
];

const allPages = sections.flatMap((section) => section.pages);

/** The option (title, text and table) with this heading, inside one question. */
const option = (page: Page, opts: { question: string; title: string }) =>
	page
		.locator("section")
		.filter({ has: page.getByRole("heading", { name: opts.question }) })
		.locator("div")
		.filter({
			has: page.locator(":scope > div > h3", { hasText: opts.title }),
		})
		.last();

for (const width of [1380, 320]) {
	test(`links reach every page at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 720 });
		await page.goto("/#/filters/bar");
		const bottom = page.getByRole("navigation", { name: "Prototypes" });
		await expect(bottom.getByRole("link")).toHaveCount(sections.length);
		for (const { name, pages } of sections) {
			const bottomLink = bottom.getByRole("link", { name, exact: true });
			await expect(bottomLink).toBeInViewport({ ratio: 1 });
			await bottomLink.click();
			await expect(page).toHaveURL(new RegExp(`${pages[0].hash}$`));
			const nav = page.getByRole("navigation", { name: `${name} pages` });
			await expect(nav.getByRole("link")).toHaveCount(pages.length);
			// Styled as tabs, but they're links: no tab roles.
			await expect(nav.getByRole("tablist")).toHaveCount(0);
			await expect(nav.getByRole("tab")).toHaveCount(0);
			// A section with one page has no other page to come back from: its link
			// goes nowhere new, so nothing moves focus to the content.
			const visits = pages.length > 1 ? [...pages.slice(1), pages[0]] : [];
			for (const { hash, link, heading } of visits) {
				const sectionLink = nav.getByRole("link", { name: link, exact: true });
				// On narrow screens the tabs scroll, and the current page's tab scrolls into view.
				await expect(nav.locator("[aria-current=page]")).toBeInViewport({
					ratio: 1,
				});
				await expect(sectionLink).toBeVisible();
				await sectionLink.click();
				await expect(
					page.getByRole("heading", { level: 1, name: heading, exact: true }),
				).toBeVisible();
				await expect(page).toHaveURL(new RegExp(`${hash}$`));
				await expect(page).toHaveTitle(`${link} – ${name} – Playground`);
				await expect(page.getByRole("main")).toBeFocused();
				await expect(nav.locator("[aria-current=page]")).toHaveText(link);
				await expect(bottom.locator("[aria-current=true]")).toHaveText(name);
			}
		}
		// The last section has one page, which the bottom link opened.
		const last = sections[sections.length - 1].pages[0];
		await expect(
			page.getByRole("heading", { level: 1, name: last.heading, exact: true }),
		).toBeVisible();
		await expect(page).toHaveTitle(
			`${last.link} – ${sections[sections.length - 1].name} – Playground`,
		);
		await expect(page.getByRole("main")).toBeFocused();
		await page.goBack();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Search dialog",
		);
	});
}

test("Tab moves through the page links and Enter opens one", async ({
	page,
}) => {
	await page.goto("/#/filters/bar");
	const nav = page.getByRole("navigation", { name: "Filters pages" });
	const links = nav.getByRole("link");
	await links.first().focus();
	for (let i = 1; i < (await links.count()); i++) {
		await page.keyboard.press("Tab");
		await expect(links.nth(i)).toBeFocused();
	}
	// Links, not tabs: arrow keys don't move between pages.
	await page.keyboard.press("ArrowLeft");
	await expect(links.last()).toBeFocused();
	await expect(page).toHaveURL(/#\/filters\/bar$/);
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/#\/filters\/ask$/);
	await expect(nav.locator("[aria-current=page]")).toHaveText(
		"Ask for filters",
	);
});

test("previous and next links step through a section's pages", async ({
	page,
}) => {
	const { name, pages } = sections[1];
	await page.goto(`/${pages[0].hash}`);
	const pager = page.getByRole("navigation", { name: "Previous and next" });
	await expect(pager.getByRole("link", { name: /^Previous/ })).toHaveCount(0);
	for (const { hash, link } of pages.slice(1)) {
		await pager.getByRole("link", { name: /^Next/ }).click();
		await expect(page).toHaveURL(new RegExp(`${hash}$`));
		await expect(page).toHaveTitle(`${link} – ${name} – Playground`);
	}
	await expect(pager.getByRole("link", { name: /^Next/ })).toHaveCount(0);
	await pager
		.getByRole("link", { name: `Previous ${pages.at(-2)?.link}` })
		.click();
	await expect(page).toHaveURL(new RegExp(`${pages.at(-2)?.hash}$`));
});

test("the first Tab can bypass navigation without changing the route", async ({
	page,
}) => {
	for (const hash of ["#/filters/bar", "#/collections"]) {
		await page.goto(`/${hash}`);
		await page.reload();
		const skip = page.getByRole("link", { name: "Skip to main content" });
		await expect(skip).toBeAttached();
		await page.keyboard.press("Tab");
		await expect(skip).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(page.getByRole("main")).toBeFocused();
		expect(new URL(page.url()).hash).toBe(hash);
	}
});

test("the theme follows system changes until overridden and syncs across tabs", async ({
	page,
	context,
}) => {
	const other = await context.newPage();
	for (const tab of [page, other]) {
		await tab.emulateMedia({ colorScheme: "light" });
		await tab.goto("/#/table");
		await expect(tab.locator("html")).toHaveAttribute(
			"data-color-scheme",
			"light",
		);
	}
	const html = page.locator("html");
	const start = page.getByRole("link", { name: "Start", exact: true });
	// No intermediate frames with light-theme text against the dark background.
	await expect(start).toHaveCSS("transition-property", "background-color");
	await expect(
		page.getByRole("link", { name: "Data tables", exact: true }),
	).toHaveCSS("transition-property", "background-color");
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(html).toHaveAttribute("data-color-scheme", "dark");
	await page.emulateMedia({ colorScheme: "light" });
	await expect(html).toHaveAttribute("data-color-scheme", "light");
	await other.getByRole("button", { name: "Switch to dark theme" }).click();
	await expect(html).toHaveAttribute("data-color-scheme", "dark");
	await page.emulateMedia({ colorScheme: "dark" });
	await page.emulateMedia({ colorScheme: "light" });
	await expect(html).toHaveAttribute("data-color-scheme", "dark");
	await other.getByRole("button", { name: "Switch to light theme" }).click();
	await expect(html).toHaveAttribute("data-color-scheme", "light");
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(html).toHaveAttribute("data-color-scheme", "dark");
});

test("the top bar switches the theme and remembers it", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/#/filters/bar");
	const html = page.locator("html");
	await expect(html).toHaveAttribute("data-color-scheme", "light");
	await page.getByRole("button", { name: "Switch to dark theme" }).click();
	await expect(html).toHaveAttribute("data-color-scheme", "dark");
	await page.reload();
	await expect(html).toHaveAttribute("data-color-scheme", "dark");
	await page.getByRole("button", { name: "Switch to light theme" }).click();
	await expect(html).toHaveAttribute("data-color-scheme", "light");
});

test("the index checks shared routes once and retries unavailable previews", async ({
	page,
}) => {
	let checks = 0;
	await page.route("**/", (route) => {
		if (route.request().resourceType() !== "fetch") return route.continue();
		checks++;
		return route.fulfill({ status: checks === 1 ? 404 : 200 });
	});
	await page.goto("/playground");
	await expect(page.locator('[data-state="down"]')).toHaveCount(5);
	expect(checks).toBe(1);
	await page.evaluate(() => window.dispatchEvent(new Event("focus")));
	await expect(page.locator('[data-state="up"]')).toHaveCount(5);
	expect(checks).toBe(2);
});

test("Copy announces failure and can retry from the keyboard", async ({
	page,
}) => {
	await page.goto("/playground");
	const copy = page.getByRole("button", { name: "Copy" });
	const status = page.getByRole("status");
	await page.evaluate(() => {
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: {
				writeText: async () => {
					throw new DOMException("Denied");
				},
			},
		});
	});
	await copy.press("Enter");
	await expect(status).toContainText("Copy failed");
	await expect(copy).toBeFocused();
	const writes: string[] = [];
	await page.exposeFunction("recordCopy", (text: string) => writes.push(text));
	await page.evaluate(() => {
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: Reflect.get(window, "recordCopy") },
		});
	});
	await copy.press("Enter");
	await expect(status).toHaveText("Copied");
	expect(writes).toEqual(["cd playground/data-table && pnpm dev"]);
});

test("the playground index links to each prototype and back", async ({
	page,
}) => {
	await page.goto("/playground");
	for (const { card, heading } of [
		{ card: "Data tables", heading: "Data table: before and after" },
		{ card: "Filters", heading: "Filters: what we found" },
		{ card: "Search", heading: "Search dialog" },
		{ card: "Contextual search", heading: "Contextual search" },
		{ card: "Issue tracker", heading: "Issues across Riverside" },
	]) {
		await expect(
			page.getByRole("article").filter({ hasText: card }).first(),
		).toHaveAttribute("data-state", "up");
		await page.getByRole("link", { name: card, exact: true }).click();
		// The tracker hides its project suffix when its container is narrow.
		await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(
			heading,
		);
		await page.getByRole("link", { name: "All prototypes" }).click();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(
			"Playground",
		);
	}
});

test("sorting options differ as described", async ({ page }) => {
	await page.goto("/#/sorting");
	const question = "How do people sort by a second column?";
	const after = async (title: string) => {
		const table = option(page, { question, title });
		await table.getByRole("button", { name: "Name", exact: true }).click();
		await table
			.getByRole("button", { name: "Status", exact: true })
			.click({ modifiers: ["Shift"] });
		return {
			caption: await table.getByText(/^Models, sorted/).textContent(),
			menus: await table.getByRole("button", { name: "Sort" }).count(),
		};
	};
	const both = "Models, sorted by name, then by status";
	expect(await after("A. Shift+click only")).toEqual({
		caption: both,
		menus: 0,
	});
	expect(await after("B. Sort menu")).toEqual({ caption: both, menus: 1 });
	expect(await after("C. One column only")).toEqual({
		caption: "Models, sorted by status",
		menus: 0,
	});
});

test("selection options differ as described", async ({ page }) => {
	await page.goto("/#/selection");
	const row = (opts: { question: string; title: string; name: string }) =>
		option(page, opts)
			.getByRole("row")
			.filter({
				has: page.getByRole("checkbox", { name: opts.name, exact: true }),
			});

	const click = "What does clicking a row do?";
	for (const [title, count] of [
		["A. The whole row", "3 rows selected"],
		["B. Only the checkbox", "0 rows selected"],
	]) {
		await row({ question: click, title, name: "Columns" })
			.getByText("Approved")
			.click();
		await expect(
			option(page, { question: click, title }).getByRole("status"),
		).toHaveText(count);
	}

	const include = "What does the count include?";
	await expect(
		option(page, { question: include, title: "A. Every" }).getByRole("status"),
	).toHaveText("3 rows selected");
	await expect(
		option(page, { question: include, title: "B. Only rows" }).getByRole(
			"status",
		),
	).toHaveText("2 rows selected, parent rows not counted");

	const fill = "Does a partly selected parent get the green fill?";
	await expect(
		row({ question: fill, title: "A. No fill", name: "Structural model" }),
	).not.toHaveClass(/Mui-selected/);
	const filled = row({
		question: fill,
		title: "B. Same fill",
		name: "Structural model",
	});
	await expect(filled).toHaveClass(/Mui-selected/);
	await expect(filled.getByRole("checkbox")).toBeChecked({
		indeterminate: true,
	});
});

test("indent options step in by the stated amount", async ({ page }) => {
	await page.goto("/#/indent");
	for (const [title, size] of [
		["A. 6px", 6],
		["B. 16px", 16],
		["C. 28px", 28],
	] as const) {
		const names = option(page, {
			question: "The same choice, six levels deep",
			title,
		}).locator("tbody th span[id]");
		await expect(names).toHaveCount(6);
		const lefts = await names.evaluateAll((nodes) =>
			nodes.map((node) => node.getBoundingClientRect().left),
		);
		expect(Math.round(lefts[5] - lefts[0])).toBe(size * 5);
	}
});

for (const mode of ["light", "dark", "forced"] as const) {
	test(`every page passes axe: ${mode}`, async ({ page }, testInfo) => {
		test.slow();
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		for (const { hash, link, heading } of allPages) {
			await page.goto(`/${hash}`);
			await page.reload();
			await expect(
				page.getByRole("heading", { level: 1, name: heading, exact: true }),
			).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await page.screenshot({
				fullPage: true,
				path: `${testInfo.config.rootDir}/../node_modules/.tmp/shots/${mode}-page-${link.replaceAll(" ", "-")}.png`,
			});
			const { violations } = await new AxeBuilder({ page }).analyze();
			expect
				.soft(
					violations.map(
						({ id, nodes }) =>
							`${link} ${id} ×${nodes.length}: ${nodes[0].target}`,
					),
				)
				.toEqual([]);
		}
	});
}

test("fits a phone-width screen without sideways page scrolling", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 640 });
	for (const { hash, link } of allPages) {
		await page.goto(`/${hash}`);
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - innerWidth,
		);
		expect.soft(overflow, link).toBeLessThanOrEqual(0);
		for (const table of await page.getByRole("table").all()) {
			const box = table.locator("..");
			if (await box.evaluate((el) => el.scrollWidth > el.clientWidth)) {
				await expect(box).toHaveAttribute("tabindex", "0");
				await expect(box).toHaveAccessibleName(/.+/);
			}
		}
	}
});
