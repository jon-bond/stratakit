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

test("the platform navigation collapses to icons and remembers it", async ({
	page,
}) => {
	await page.goto("/#/collections");
	const nav = page.getByRole("navigation", { name: "Platform" });
	await expect(nav).toHaveCSS("width", "240px");
	await button(page, "Collapse navigation").click();
	await expect(nav).toHaveCSS("width", "56px");
	await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute(
		"title",
		"Home",
	);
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
