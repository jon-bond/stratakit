/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";
import { interpret } from "../src/filters/ask.ts";

import type { Page } from "@playwright/test";

const askBox = (page: Page) =>
	page.getByRole("textbox", { name: "Ask for filters", exact: true });
const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });
const outcome = (page: Page) => page.getByTestId("ask-outcome");
const count = (page: Page, text: string) =>
	expect(
		page.getByRole("status").filter({ hasText: /clashes in North span$/ }),
	).toHaveText(text);
const chips = (page: Page) =>
	page
		.getByRole("list", { name: "Filters that are on" })
		.getByRole("button", { name: /^(?!Remove )/ });
const search = (page: Page) =>
	page.getByRole("searchbox", { name: "Search ID or element" });
const suggestions = (page: Page) =>
	page.getByRole("list", { name: "Suggestions" }).getByRole("listitem");

async function ask(page: Page, request: string) {
	await button(page, request).click();
	await expect(askBox(page)).toHaveValue(request);
	await button(page, "Ask").click();
}

test.describe("interpret", () => {
	test("open clearance clashes on beams", () => {
		expect(interpret({ request: "open clearance clashes on beams" })).toEqual({
			kind: "understood",
			on: { status: ["Open"], type: ["Clearance"] },
			suggested: [],
			search: "Beam",
		});
	});

	for (const { request, on, suggested } of [
		{
			request: "new or open collisions",
			on: { status: ["New", "Open"], type: ["Collision"] },
			suggested: [],
		},
		{
			request: "everything that isn't resolved",
			on: { status: ["New", "Open"] },
			suggested: [],
		},
		{
			request: "parts that are too close together",
			on: {},
			suggested: [{ fieldId: "type", value: "Clearance" }],
		},
		{
			request: "open clashes that need more room",
			on: { status: ["Open"] },
			suggested: [{ fieldId: "type", value: "Clearance" }],
		},
	]) {
		test(request, () => {
			expect(interpret({ request })).toEqual({
				kind: "understood",
				on,
				suggested,
				search: "",
			});
		});
	}

	test("clashes older than 30 days is not understood", () => {
		expect(interpret({ request: "clashes older than 30 days" })).toEqual({
			kind: "not-understood",
			reason: "There is no date field.",
		});
	});

	test("a request that isn't an example is unknown", () => {
		expect(interpret({ request: "show me the pier clashes" })).toEqual({
			kind: "unknown",
		});
	});

	test("0.85 turns a value on, 0.5 suggests it, less leaves it off", () => {
		const model = () => ({
			"status:New": 0.85,
			"status:Open": 0.8499,
			"status:Resolved": 0.5,
			"type:Clearance": 0.4999,
		});
		expect(interpret({ request: "anything", model })).toEqual({
			kind: "understood",
			on: { status: ["New"] },
			suggested: [
				{ fieldId: "status", value: "Open" },
				{ fieldId: "status", value: "Resolved" },
			],
			search: "",
		});
	});

	test("nothing likely enough is not understood", () => {
		const model = () => ({ "status:Open": 0.3 });
		expect(interpret({ request: "anything", model })).toEqual({
			kind: "not-understood",
			reason: "It didn't match any Status or Type, or an element name.",
		});
	});

	test("an element name alone is enough", () => {
		expect(interpret({ request: "the ducts", model: () => ({}) })).toEqual({
			kind: "understood",
			on: {},
			suggested: [],
			search: "Duct",
		});
	});

	test("ignores case, spacing and a full stop", () => {
		expect(interpret({ request: "  New or OPEN   collisions. " })).toEqual(
			interpret({ request: "new or open collisions" }),
		);
	});
});

test.describe("ask for filters page", () => {
	test.beforeEach(async ({ page }) => {
		await page.goto("/#/filters/ask");
		await count(page, "8 of 8 clashes in North span");
		await page.evaluate(() => document.fonts.ready);
	});

	test("the page says the answers are simulated", async ({ page }) => {
		await expect(page.getByRole("main")).toContainText("simulated");
		await expect(askBox(page)).not.toBeFocused();
	});

	for (const { request, chipNames, searchText, total, said } of [
		{
			request: "open clearance clashes on beams",
			chipNames: ["Status: Open", "Type: Clearance"],
			searchText: "Beam",
			total: 2,
			said: "Turned on Status: Open and Type: Clearance. Searched for “Beam”.",
		},
		{
			request: "new or open collisions",
			chipNames: ["Status: New or Open", "Type: Collision"],
			searchText: "",
			total: 2,
			said: "Turned on Status: New or Open and Type: Collision.",
		},
		{
			request: "everything that isn't resolved",
			chipNames: ["Status: New or Open"],
			searchText: "",
			total: 5,
			said: "Turned on Status: New or Open.",
		},
		{
			request: "parts that are too close together",
			chipNames: [],
			searchText: "",
			total: 8,
			said: "Nothing turned on. Suggested, off until you accept it: Type: Clearance.",
		},
		{
			request: "open clashes that need more room",
			chipNames: ["Status: Open"],
			searchText: "",
			total: 3,
			said: "Turned on Status: Open. Suggested, off until you accept it: Type: Clearance.",
		},
	]) {
		test(`example: ${request}`, async ({ page }) => {
			await ask(page, request);
			await expect(outcome(page)).toHaveText(said);
			await expect(chips(page)).toHaveText(chipNames);
			await expect(search(page)).toHaveValue(searchText);
			await count(page, `${total} of 8 clashes in North span`);
			await expect(
				button(
					page,
					chipNames.length ? `Filter (${chipNames.length})` : "Filter",
				),
			).toBeVisible();
		});
	}

	test("example: clashes older than 30 days, then search the words", async ({
		page,
	}) => {
		await ask(page, "open clearance clashes on beams");
		await ask(page, "clashes older than 30 days");
		await expect(outcome(page)).toHaveText(
			"Not understood. There is no date field. Your filters and search haven't changed.",
		);
		await expect(chips(page)).toHaveText(["Status: Open", "Type: Clearance"]);
		await expect(search(page)).toHaveValue("Beam");
		await count(page, "2 of 8 clashes in North span");

		await button(page, "Search for these words instead").click();
		await expect(search(page)).toHaveValue("clashes older than 30 days");
		await count(page, "0 of 8 clashes in North span");
		await expect(button(page, "Undo")).toBeFocused();
		await button(page, "Undo").click();
		await expect(search(page)).toHaveValue("Beam");
		await count(page, "2 of 8 clashes in North span");
		await expect(askBox(page)).toBeFocused();
	});

	test("a request that isn't an example says the demo only knows its examples", async ({
		page,
	}) => {
		await ask(page, "everything that isn't resolved");
		await askBox(page).fill("show me the pier clashes");
		await askBox(page).press("Enter");
		await expect(outcome(page)).toHaveText(
			"This demo only knows its six examples. Choose one and press Ask. Nothing has changed.",
		);
		await expect(button(page, "Search for these words instead")).toHaveCount(0);
		await count(page, "5 of 8 clashes in North span");
	});

	test("accepting a suggestion makes it a normal chip", async ({ page }) => {
		await ask(page, "open clashes that need more room");
		const suggestion = suggestions(page).first();
		await expect(suggestion).toContainText("Suggested");
		await expect(suggestion).toContainText("Type: Clearance");
		await expect(suggestion).toContainText("If accepted, 2 of 8");
		// A suggestion changes nothing until accepted.
		await count(page, "3 of 8 clashes in North span");

		await button(page, "Accept Type: Clearance").click();
		await expect(suggestions(page)).toHaveCount(0);
		await expect(chips(page)).toHaveText(["Status: Open", "Type: Clearance"]);
		await expect(button(page, "Filter (2)")).toBeVisible();
		await count(page, "2 of 8 clashes in North span");
		await expect(outcome(page)).toHaveText("Turned on Type: Clearance.");
		await expect(outcome(page)).toBeFocused();

		await page
			.getByRole("button", { name: "Remove Type: Clearance", exact: true })
			.click();
		await count(page, "3 of 8 clashes in North span");
	});

	test("dismissing a suggestion leaves the filters alone", async ({ page }) => {
		await ask(page, "parts that are too close together");
		await expect(suggestions(page).first()).toContainText(
			"If accepted, 4 of 8",
		);
		await button(page, "Dismiss Type: Clearance").click();
		await expect(suggestions(page)).toHaveCount(0);
		await count(page, "8 of 8 clashes in North span");
	});

	test("a new request replaces the last one, and Undo brings it back", async ({
		page,
	}) => {
		await ask(page, "open clearance clashes on beams");
		await count(page, "2 of 8 clashes in North span");
		await ask(page, "everything that isn't resolved");
		await expect(chips(page)).toHaveText(["Status: New or Open"]);
		await expect(search(page)).toHaveValue("");
		await count(page, "5 of 8 clashes in North span");

		await button(page, "Undo").click();
		await expect(outcome(page)).toHaveText(
			"Undone. Your filters and search are back as they were.",
		);
		await expect(chips(page)).toHaveText(["Status: Open", "Type: Clearance"]);
		await expect(search(page)).toHaveValue("Beam");
		await count(page, "2 of 8 clashes in North span");
		await expect(button(page, "Undo")).toHaveCount(0);
	});

	test("the outcome is announced", async ({ page }) => {
		// Rendered empty up front, because a live region that mounts with its text often isn't read.
		await expect(outcome(page)).toHaveRole("status");
		await expect(outcome(page)).toBeEmpty();
		await ask(page, "new or open collisions");
		await expect(outcome(page)).toHaveRole("status");
		await expect(outcome(page)).not.toBeEmpty();
	});

	for (const mode of ["light", "dark", "forced"] as const) {
		test(`passes axe and fits 320px with suggestions and messages: ${mode}`, async ({
			page,
		}, testInfo) => {
			await page.setViewportSize({ width: 320, height: 640 });
			await page.emulateMedia({
				colorScheme: mode === "dark" ? "dark" : "light",
				forcedColors: mode === "forced" ? "active" : "none",
			});
			const check = async (name: string) => {
				await page.screenshot({
					fullPage: true,
					path: `${testInfo.config.rootDir}/../node_modules/.tmp/shots/${mode}-ask-${name}.png`,
				});
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - innerWidth,
				);
				expect.soft(overflow, name).toBeLessThanOrEqual(0);
				const { violations } = await new AxeBuilder({ page }).analyze();
				expect
					.soft(
						violations.map(({ id, nodes }) => `${id}: ${nodes[0].target}`),
						name,
					)
					.toEqual([]);
			};

			await ask(page, "open clashes that need more room");
			await check("suggestion");
			await ask(page, "clashes older than 30 days");
			await check("not-understood");
			await askBox(page).fill("hello");
			await button(page, "Ask").click();
			await check("unknown");
		});
	}
});
