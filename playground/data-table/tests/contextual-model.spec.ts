/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The rules behind the contextual search, without a page.
import { expect, test } from "@playwright/test";
import {
	collectionFields,
	countInPlace,
	countInProject,
	describeChanges,
	explainNoMatches,
	findPlaces,
	findWhatHides,
	getMatches,
	initialSearchState,
	planTransfer,
	revealClash,
	searchReducer,
	sortClashes,
	withoutWhatHides,
} from "../src/contextual/model.ts";
import { projectClashes } from "../src/search/project.ts";

import type {
	CollectionState,
	SearchAction,
	SearchState,
	Target,
} from "../src/contextual/model.ts";

const ids = (clashes: { id: string }[]) => clashes.map(({ id }) => id);
const clash = (id: string) => {
	const found = projectClashes.find((other) => other.id === id);
	if (!found) throw new Error(`No clash ${id}`);
	return found;
};

const openInNorthSpan: CollectionState = {
	scope: "North span",
	search: "",
	conditions: { status: ["Open"] },
};

const run = (actions: SearchAction[], from = initialSearchState) =>
	actions.reduce(searchReducer, from);

test.describe("targets", () => {
	const typed: SearchState = run([
		{ type: "text", target: "places", text: "pier" },
		{ type: "text", target: "project", text: "drain" },
		{ type: "preview", key: "clash:C-101" },
	]);
	const all: Target[] = ["clashes", "places", "project"];

	test("changing the target changes no words and no preview", () => {
		for (const first of all) {
			for (const second of all) {
				const state = run(
					[
						{ type: "target", target: first },
						{ type: "target", target: second },
						{ type: "back" },
					],
					typed,
				);
				expect(state.texts).toEqual(typed.texts);
				expect(state.previewKey).toBe(typed.previewKey);
			}
		}
	});

	test("the project remembers which section to go back to", () => {
		const state = run([
			{ type: "target", target: "places" },
			{ type: "target", target: "project" },
		]);
		expect(state).toMatchObject({ target: "project", local: "places" });
		expect(searchReducer(state, { type: "back" }).target).toBe("places");
		// Going back from a section goes nowhere.
		expect(run([{ type: "back" }]).target).toBe("clashes");
	});

	test("typing changes one target's words only", () => {
		const state = searchReducer(typed, {
			type: "text",
			target: "places",
			text: "deck",
		});
		expect(state.texts).toEqual({ places: "deck", project: "drain" });
		expect(state.target).toBe(typed.target);
		// A place's words have nothing to do with a project preview.
		expect(state.previewKey).toBe("clash:C-101");
		expect(
			searchReducer(typed, { type: "text", target: "project", text: "dra" })
				.previewKey,
		).toBeNull();
	});

	test("words reach the project only when they are carried", () => {
		const state = searchReducer(typed, { type: "carry", words: "deck" });
		expect(state).toMatchObject({
			target: "project",
			local: "clashes",
			texts: { places: "pier", project: "deck" },
			previewKey: null,
		});
	});
});

test.describe("the numbers in the scenarios", () => {
	test("“deck” finds no open clashes, 2 places and 4 project results", () => {
		const state = { ...openInNorthSpan, search: "deck" };
		expect(getMatches(state)).toEqual([]);
		expect(ids(getMatches({ ...state, conditions: {} }))).toEqual(["C-102"]);
		expect(findPlaces("deck").map(({ path }) => path)).toEqual([
			"North span / Deck",
			"South span / Deck",
		]);
		expect(countInProject("deck")).toBe(4);
	});

	test("an offer to search the project counts what its filters leave", () => {
		// C-102 is resolved, so Open only leaves the two places and the document.
		expect(countInProject("deck", { status: ["Open"] })).toBe(3);
		expect(countInProject("", { status: ["Open"] })).toBe(0);
	});

	test("North span starts with 3 open clashes of 8", () => {
		expect(ids(getMatches(openInNorthSpan))).toEqual([
			"C-101",
			"C-104",
			"C-107",
		]);
		expect(countInPlace("North span", openInNorthSpan)).toEqual({
			matching: 3,
			total: 8,
		});
		expect(countInPlace("South span / Deck", openInNorthSpan)).toEqual({
			matching: 1,
			total: 3,
		});
	});

	test("open “drain” clashes move the table up to the bridge", () => {
		const transfer = planTransfer({
			words: "drain",
			draft: { status: ["Open"] },
			current: openInNorthSpan,
		});
		expect(ids(transfer.matches)).toEqual(["C-101", "C-201"]);
		expect(transfer.next).toEqual({
			scope: "Riverside bridge",
			search: "drain",
			conditions: { status: ["Open"] },
		});
		expect(ids(getMatches(transfer.next))).toEqual(["C-101", "C-201"]);
		expect(countInPlace("Riverside bridge", transfer.next).total).toBe(14);
		expect(transfer.lines).toEqual([
			{
				label: "Place",
				from: "North span",
				to: "Riverside bridge",
				changed: true,
			},
			{ label: "Search", from: "None", to: "drain", changed: true },
			{ label: "Status", from: "Open", to: "Open", changed: false },
		]);
		expect(describeChanges(transfer.lines)).toBe("Place and search changed.");
	});
});

test.describe("transfers", () => {
	test("the place stays when it already holds every match", () => {
		const transfer = planTransfer({
			words: "cable",
			draft: {},
			current: { scope: "North span", search: "", conditions: {} },
		});
		// C-202 is in South span, so the table has to move.
		expect(transfer.next.scope).toBe("Riverside bridge");
		const local = planTransfer({
			words: "pier 3",
			draft: {},
			current: { scope: "North span", search: "", conditions: {} },
		});
		expect(ids(local.matches)).toEqual(["C-104"]);
		expect(local.next.scope).toBe("North span");
		expect(describeChanges(local.lines)).toBe("Search changed.");
	});

	test("filters that the draft doesn't have are listed as removed", () => {
		const transfer = planTransfer({
			words: "drain",
			draft: { type: ["Clearance"] },
			current: { ...openInNorthSpan, search: "drain" },
		});
		expect(transfer.lines.slice(1)).toEqual([
			{ label: "Search", from: "drain", to: "drain", changed: false },
			{ label: "Status", from: "Open", to: "Any", changed: true },
			{ label: "Type", from: "Any", to: "Clearance", changed: true },
		]);
		expect(describeChanges(transfer.lines)).toBe("Place and filters changed.");
	});

	test("says so when nothing would change", () => {
		const current = { ...openInNorthSpan, search: "beam" };
		const transfer = planTransfer({
			words: "beam",
			draft: current.conditions,
			current: { ...current, scope: "Riverside bridge" },
		});
		expect(describeChanges(transfer.lines)).toBe("Nothing changed.");
	});
});

test.describe("why the table is empty", () => {
	test("names the one filter to take off", () => {
		const reason = explainNoMatches({ ...openInNorthSpan, search: "deck" });
		expect(reason).toMatchObject({ cause: "filter", count: 1 });
		expect(reason.cause === "filter" && reason.field.label).toBe("Status");
	});

	test("blames the filters together when no single one is enough", () => {
		// C-102 is a resolved collision.
		const reason = explainNoMatches({
			scope: "North span",
			search: "deck",
			conditions: { status: ["Open"], type: ["Clearance"] },
		});
		expect(reason).toEqual({ cause: "filters", count: 1 });
	});

	test("blames the search when the place has no such clash", () => {
		expect(explainNoMatches({ ...openInNorthSpan, search: "parapet" })).toEqual(
			{ cause: "search", count: 3 },
		);
	});

	test("never offers a change that leaves the table empty", () => {
		// No clash has that type, so clearing the search alone would still show none.
		const conditions = { status: ["Open"], type: ["Nothing"] };
		expect(
			explainNoMatches({ scope: "North span", search: "parapet", conditions }),
		).toEqual({ cause: "both", count: 8 });
	});

	test("shows a clash that several things hide in one step", () => {
		const state = {
			scope: "South span",
			search: "parapet",
			conditions: { status: ["Open"] },
		};
		const clash = getMatches({
			scope: "North span",
			search: "C-102",
			conditions: {},
		})[0];
		const { causes, next } = revealClash(clash, state);
		expect(causes.map(({ cause }) => cause)).toEqual(
			expect.arrayContaining(["place", "search", "filter"]),
		);
		expect(ids(getMatches(next))).toContain("C-102");
		expect(findWhatHides(clash, next)).toBeNull();
	});

	test("blames nothing when the place is empty", () => {
		expect(
			explainNoMatches({
				scope: "Nowhere",
				search: "",
				conditions: {},
			}),
		).toEqual({ cause: "place" });
	});
});

test.describe("why a clash isn't in the table", () => {
	test("C-102 is hidden by Status, and taking it off shows it", () => {
		const hiddenBy = findWhatHides(clash("C-102"), openInNorthSpan);
		expect(hiddenBy?.cause === "filter" && hiddenBy.field.id).toBe("status");
		if (!hiddenBy) return;
		const next = withoutWhatHides({
			clash: clash("C-102"),
			hiddenBy,
			state: openInNorthSpan,
		});
		expect(next).toEqual({ scope: "North span", search: "", conditions: {} });
		expect(findWhatHides(clash("C-102"), next)).toBeNull();
	});

	test("the place comes before the search, and the search before a filter", () => {
		const state = { ...openInNorthSpan, search: "rebar" };
		const south = clash("C-203");
		const first = findWhatHides(south, state);
		expect(first).toEqual({ cause: "place" });
		if (!first) return;
		const moved = withoutWhatHides({ clash: south, hiddenBy: first, state });
		expect(moved.scope).toBe("South span / Deck");
		expect(moved.search).toBe("rebar");
		expect(findWhatHides(south, moved)).toEqual({ cause: "search" });
	});

	test("a clash that is shown is hidden by nothing", () => {
		expect(findWhatHides(clash("C-101"), openInNorthSpan)).toBeNull();
	});
});

test.describe("sort and fields", () => {
	test("sorts a copy, and keeps ties in ID order", () => {
		const north = getMatches({
			scope: "North span",
			search: "",
			conditions: {},
		});
		expect(ids(sortClashes(north, "status")).slice(0, 4)).toEqual([
			"C-103",
			"C-106",
			"C-101",
			"C-104",
		]);
		expect(ids(sortClashes(north, "elements"))[0]).toBe("C-103");
		expect(ids(north)[0]).toBe("C-101");
	});

	test("every clash has someone, and the shared fields come first", () => {
		const [status, type, assignee] = collectionFields;
		expect([status.id, type.id, assignee.id]).toEqual([
			"status",
			"type",
			"assignee",
		]);
		for (const each of projectClashes) {
			expect(assignee.values).toContain(assignee.getValue(each));
		}
	});
});
