/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "../../../apps/test-app/node_modules/@axe-core/playwright/dist/index.js";

import type { Page } from "@playwright/test";

const checkbox = (page: Page, name: string) =>
	page.getByRole("checkbox", { name, exact: true });
const expander = (page: Page, name: string) =>
	page.getByRole("button", { name: `${name} sub-rows`, exact: true });
const row = (page: Page, name: string) =>
	page.getByRole("row").filter({ has: checkbox(page, name) });
const header = (page: Page, name: string) =>
	page.getByRole("columnheader", { name });
const rowNames = (page: Page) =>
	page.locator("tbody th span[id]").allTextContents();

const initialRows = [
	"Structural model",
	"Columns",
	"Concrete columns",
	"Steel columns",
	"Beams",
	"Foundations",
	"Architectural model",
	"Mechanical model",
];

test.beforeEach(async ({ page }) => {
	await page.goto("/#/table");
	await expect(page.getByRole("table")).toBeVisible();
});

test("opens as drawn, with sub-rows sorted inside their parent", async ({
	page,
}) => {
	await expect(
		page.getByRole("table", {
			name: "Models, sorted by status, then by elements",
		}),
	).toBeVisible();
	expect(await rowNames(page)).toEqual(initialRows);
	await expect(page.getByRole("status")).toHaveText("3 rows selected");
	await expect(checkbox(page, "Structural model")).toBeChecked({
		indeterminate: true,
	});
	await expect(row(page, "Structural model")).not.toHaveClass(/Mui-selected/);
	await expect(row(page, "Columns")).toHaveClass(/Mui-selected/);
	await expect(page.getByText("Columns, level 2", { exact: true })).toHaveCount(
		1,
	);
});

test("expands and collapses from the keyboard, keeping focus", async ({
	page,
}) => {
	const beams = expander(page, "Beams");
	await expect(beams).toHaveAttribute("aria-expanded", "false");
	await beams.focus();
	for (const key of ["Enter", "Space"]) {
		await page.keyboard.press(key);
		await expect(beams).toHaveAttribute("aria-expanded", "true");
		await expect(beams).toBeFocused();
		const names = await rowNames(page);
		expect(
			names.slice(names.indexOf("Beams"), names.indexOf("Beams") + 3),
		).toEqual(["Beams", "Secondary beams", "Primary beams"]);
		await page.keyboard.press(key);
		await expect(beams).toHaveAttribute("aria-expanded", "false");
		await expect(beams).toBeFocused();
		await expect(checkbox(page, "Primary beams")).toHaveCount(0);
	}
	await expect(page.getByRole("status")).toHaveText("3 rows selected");
});

test("only an overflowing table adds a keyboard stop for sideways scrolling", async ({
	page,
}) => {
	const box = page.getByRole("table").locator("..");
	await expect(box).not.toHaveAttribute("tabindex", "0");
	await page.setViewportSize({ width: 320, height: 640 });
	await expect(box).toHaveAttribute("tabindex", "0");
	await page.getByRole("button", { name: "Sort", exact: true }).press("Tab");
	await expect(box).toBeFocused();
	await page.keyboard.press("ArrowRight");
	await expect
		.poll(() => box.evaluate((el) => el.scrollLeft))
		.toBeGreaterThan(0);
	await page.setViewportSize({ width: 1380, height: 720 });
	await expect(box).not.toHaveAttribute("tabindex", "0");
});

test("tabs through checkbox and expander, with no stop on leaf rows", async ({
	page,
}) => {
	await checkbox(page, "Columns").focus();
	await page.keyboard.press("Tab");
	await expect(expander(page, "Columns")).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(checkbox(page, "Concrete columns")).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(checkbox(page, "Steel columns")).toBeFocused();
});

test("keeps parents in step with their sub-rows", async ({ page }) => {
	const status = page.getByRole("status");

	await checkbox(page, "Steel columns").press("Space");
	await expect(status).toHaveText("1 row selected");
	await expect(checkbox(page, "Columns")).toBeChecked({ indeterminate: true });
	await expect(row(page, "Columns")).not.toHaveClass(/Mui-selected/);

	await checkbox(page, "Steel columns").press("Space");
	await expect(status).toHaveText("3 rows selected");
	await expect(checkbox(page, "Columns")).toBeChecked();

	// A mixed parent selects everything under it, three levels deep.
	await checkbox(page, "Structural model").press("Space");
	await expect(status).toHaveText("8 rows selected");
	await expect(checkbox(page, "Structural model")).toBeChecked();
	await checkbox(page, "Structural model").press("Space");
	await expect(status).toHaveText("0 rows selected");
});

test("row click adds and removes, and ignores the expander and checkbox", async ({
	page,
}) => {
	const status = page.getByRole("status");
	await row(page, "Foundations").getByText("Draft").click();
	await expect(status).toHaveText("4 rows selected");
	await row(page, "Foundations").getByText("Draft").click();
	await expect(status).toHaveText("3 rows selected");

	await expander(page, "Beams").click();
	await expect(status).toHaveText("3 rows selected");
	await checkbox(page, "Foundations").click();
	await expect(status).toHaveText("4 rows selected");

	// Dragging across text selects the text, not the row.
	const text = row(page, "Mechanical model").getByText("In review");
	// Centred, so the fixed bottom bar can't cover it.
	await text.evaluate((node) => node.scrollIntoView({ block: "center" }));
	const box = await text.boundingBox();
	if (!box) throw new Error("No bounding box");
	await page.mouse.move(box.x + 1, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + 40, box.y + box.height / 2, { steps: 5 });
	await page.mouse.up();
	expect(await page.evaluate(() => String(getSelection()))).not.toBe("");
	await expect(status).toHaveText("4 rows selected");
});

test("sorts from the headers, with Shift+click for a second column", async ({
	page,
}) => {
	const table = page.getByRole("table");
	await expect(header(page, "Status")).toHaveAttribute(
		"aria-sort",
		"ascending",
	);
	await expect(page.locator("[aria-sort]")).toHaveCount(1);
	await expect(
		header(page, "Elements").getByRole("button"),
	).toHaveAccessibleDescription("then sorted descending, change sort");

	const name = header(page, "Name").getByRole("button");
	await name.press("Enter");
	await expect(name).toBeFocused();
	await expect(table).toHaveAccessibleName("Models, sorted by name");
	expect((await rowNames(page))[0]).toBe("Architectural model");
	await name.press("Space");
	await expect(header(page, "Name")).toHaveAttribute("aria-sort", "descending");

	await header(page, "Status")
		.getByRole("button")
		.click({ modifiers: ["Shift"] });
	await expect(table).toHaveAccessibleName(
		"Models, sorted by name, then by status",
	);
	// A third column replaces the second, not the first.
	await header(page, "Elements")
		.getByRole("button")
		.click({ modifiers: ["Shift"] });
	await expect(table).toHaveAccessibleName(
		"Models, sorted by name, then by elements",
	);
	await expect(page.getByRole("status")).toHaveText("3 rows selected");
});

test("sorts from the Sort popover", async ({ page }) => {
	const sort = page.getByRole("button", { name: "Sort", exact: true });
	const caption = page.getByText(/^Models, sorted by/);
	await sort.press("Enter");
	const dialog = page.getByRole("dialog", { name: "Sort" });
	await expect(dialog).toBeVisible();
	expect(
		await dialog.evaluate((node) => node.contains(document.activeElement)),
	).toBe(true);

	const field = (name: string) =>
		dialog.getByRole("combobox", { name, exact: true });
	const choose = async (opts: { field: string; option: string }) => {
		await field(opts.field).click();
		await page.getByRole("option", { name: opts.option, exact: true }).click();
		await expect(page.getByRole("listbox")).toHaveCount(0);
	};

	await expect(field("Order for sort by")).toHaveText("Ascending");
	await expect(field("Order for then by")).toHaveText("Descending");

	await choose({ field: "Order for then by", option: "Ascending" });
	expect((await rowNames(page))[1]).toBe("Beams");

	await choose({ field: "Then by", option: "None" });
	await expect(caption).toHaveText("Models, sorted by status");
	await expect(field("Order for then by")).toBeDisabled();
	await choose({ field: "Then by", option: "Name" });
	await expect(caption).toHaveText("Models, sorted by status, then by name");
	await expect(field("Then by")).toBeFocused();
	// Picking the second column as the first swaps them.
	await choose({ field: "Sort by", option: "Name" });
	await expect(caption).toHaveText("Models, sorted by name, then by status");

	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	await expect(sort).toBeFocused();
	await expect(caption).toHaveText("Models, sorted by name, then by status");
});

for (const mode of ["light", "dark", "forced"] as const) {
	test(`axe and screenshots: ${mode}`, async ({ page }, testInfo) => {
		await page.emulateMedia({
			colorScheme: mode === "dark" ? "dark" : "light",
			forcedColors: mode === "forced" ? "active" : "none",
		});
		await page.reload();
		await expect(page.getByRole("table")).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		const shot = (name: string) =>
			page.screenshot({
				fullPage: true,
				path: `${testInfo.config.rootDir}/../node_modules/.tmp/shots/${mode}-${name}.png`,
			});
		const scan = async () =>
			(await new AxeBuilder({ page }).analyze()).violations.map(
				({ id, nodes }) => `${id}: ${nodes.map((n) => n.html).join(" | ")}`,
			);

		await shot("table");
		expect.soft(await scan()).toEqual([]);
		await page.getByRole("button", { name: "Sort", exact: true }).click();
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.waitForTimeout(400);
		await shot("sort");
		expect.soft(await scan()).toEqual([]);
	});
}
