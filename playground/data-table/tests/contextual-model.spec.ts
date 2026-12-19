/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The rules behind the contextual search, without a page.
import { expect, test } from "@playwright/test";
import {
	countInPlace,
	countInProject,
	describeChanges,
	explainNoMatches,
	findPlaces,
	findWhatHides,
	getMatches,
	initialSearchState,
	planTransfer,
	revealIssue,
	searchReducer,
	sortIssues,
	withoutWhatHides,
} from "../src/contextual/model.ts";
import { getIssuePlace, projectIssues } from "../src/contextual/project.ts";
import { places } from "../src/search/project.ts";

import type {
	CollectionState,
	SearchAction,
	SearchState,
	SortId,
	Target,
} from "../src/contextual/model.ts";

const ids = (issues: { id: string }[]) => issues.map(({ id }) => id);
const issue = (id: string) => {
	const found = projectIssues.find((other) => other.id === id);
	if (!found) throw new Error(`No issue ${id}`);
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
		{ type: "preview", key: "issue:I-122" },
	]);
	const all: Target[] = ["issues", "places", "project"];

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
		expect(run([{ type: "back" }]).target).toBe("issues");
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
		expect(state.previewKey).toBe("issue:I-122");
		expect(
			searchReducer(typed, { type: "text", target: "project", text: "dra" })
				.previewKey,
		).toBeNull();
	});

	test("words reach the project only when they are carried", () => {
		const state = searchReducer(typed, { type: "carry", words: "deck" });
		expect(state).toMatchObject({
			target: "project",
			local: "issues",
			texts: { places: "pier", project: "deck" },
			previewKey: null,
		});
	});
});

test.describe("the numbers in the scenarios", () => {
	test("“deck” finds no open issues, 2 places and 5 project results", () => {
		const state = { ...openInNorthSpan, search: "deck" };
		expect(getMatches(state)).toEqual([]);
		expect(ids(getMatches({ ...state, conditions: {} }))).toEqual(["I-124"]);
		expect(findPlaces("deck").map(({ path }) => path)).toEqual([
			"North span / Deck",
			"South span / Deck",
		]);
		expect(countInProject("deck")).toBe(5);
	});

	test("an offer to search the project counts what its filters leave", () => {
		// I-124 is closed, so Open only leaves I-113, two places and a document.
		expect(countInProject("deck", { status: ["Open"] })).toBe(4);
		expect(countInProject("", { status: ["Open"] })).toBe(0);
	});

	test("North span starts with 6 open issues of 14", () => {
		expect(ids(getMatches(openInNorthSpan))).toEqual([
			"I-101",
			"I-103",
			"I-109",
			"I-110",
			"I-122",
			"I-126",
		]);
		expect(countInPlace("North span", openInNorthSpan)).toEqual({
			matching: 6,
			total: 14,
		});
		expect(countInPlace("South span / Deck", openInNorthSpan)).toEqual({
			matching: 3,
			total: 6,
		});
	});

	test("open “miss” issues move the table up to the bridge", () => {
		const transfer = planTransfer({
			words: "miss",
			draft: { status: ["Open"] },
			current: openInNorthSpan,
		});
		expect(ids(transfer.matches)).toEqual(["I-122", "I-130"]);
		expect(transfer.next).toEqual({
			scope: "Riverside bridge",
			search: "miss",
			conditions: { status: ["Open"] },
		});
		expect(ids(getMatches(transfer.next))).toEqual(["I-122", "I-130"]);
		expect(countInPlace("Riverside bridge", transfer.next).total).toBe(30);
		expect(transfer.lines).toEqual([
			{
				label: "Place",
				from: "North span",
				to: "Riverside bridge",
				changed: true,
			},
			{ label: "Search", from: "None", to: "miss", changed: true },
			{ label: "Status", from: "Open", to: "Open", changed: false },
		]);
		expect(describeChanges(transfer.lines)).toBe("Place and search changed.");
	});
});

test.describe("transfers", () => {
	test("the place stays when it already holds every match", () => {
		const current = { scope: "North span", search: "", conditions: {} };
		// I-120 is in South span, so the table has to move.
		const away = planTransfer({ words: "cable", draft: {}, current });
		expect(away.next.scope).toBe("Riverside bridge");
		const local = planTransfer({ words: "pier 3", draft: {}, current });
		expect(ids(local.matches)).toEqual(["I-126"]);
		expect(local.next.scope).toBe("North span");
		expect(describeChanges(local.lines)).toBe("Search changed.");
	});

	test("filters that the draft doesn't have are listed as removed", () => {
		const transfer = planTransfer({
			words: "miss",
			draft: { highPriority: ["Yes"] },
			current: { ...openInNorthSpan, search: "miss" },
		});
		expect(transfer.lines.slice(1)).toEqual([
			{ label: "Search", from: "miss", to: "miss", changed: false },
			{ label: "Status", from: "Open", to: "Any", changed: true },
			{ label: "High priority", from: "Any", to: "Yes", changed: true },
		]);
		expect(describeChanges(transfer.lines)).toBe("Place and filters changed.");
	});

	test("names dates and people in words", () => {
		const { lines } = planTransfer({
			words: "",
			draft: { opened: ["last-7"], assignee: ["acct-0002"] },
			current: { scope: "Riverside bridge", search: "", conditions: {} },
		});
		expect(lines.slice(2).map(({ to }) => to)).toEqual([
			"Jane Doe (jdoe)",
			"Last 7 days",
		]);
	});

	test("says so when nothing would change", () => {
		const current = { ...openInNorthSpan, search: "miss" };
		const transfer = planTransfer({
			words: "miss",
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
		// I-124 is closed, and isn't high priority.
		const reason = explainNoMatches({
			scope: "North span",
			search: "deck",
			conditions: { status: ["Open"], highPriority: ["Yes"] },
		});
		expect(reason).toEqual({ cause: "filters", count: 1 });
	});

	test("blames the search when the place has no such issue", () => {
		expect(
			explainNoMatches({ ...openInNorthSpan, search: "handrail" }),
		).toEqual({ cause: "search", count: 6 });
	});

	test("never offers a change that leaves the table empty", () => {
		// No issue is for that account, so clearing the search alone would still show none.
		const conditions = { status: ["Open"], assignee: ["nobody"] };
		expect(
			explainNoMatches({ scope: "North span", search: "handrail", conditions }),
		).toEqual({ cause: "both", count: 14 });
	});

	test("blames nothing when the place is empty", () => {
		expect(
			explainNoMatches({ scope: "Nowhere", search: "", conditions: {} }),
		).toEqual({ cause: "place" });
	});
});

test.describe("why an issue isn't in the table", () => {
	test("I-124 is hidden by Status, and taking it off shows it", () => {
		const hiddenBy = findWhatHides(issue("I-124"), openInNorthSpan);
		expect(hiddenBy?.cause === "filter" && hiddenBy.field.id).toBe("status");
		if (!hiddenBy) return;
		const next = withoutWhatHides({
			issue: issue("I-124"),
			hiddenBy,
			state: openInNorthSpan,
		});
		expect(next).toEqual({ scope: "North span", search: "", conditions: {} });
		expect(findWhatHides(issue("I-124"), next)).toBeNull();
	});

	test("the place comes before the search, and the search before a filter", () => {
		const state = { ...openInNorthSpan, search: "bearing" };
		const south = issue("I-117");
		const first = findWhatHides(south, state);
		expect(first).toEqual({ cause: "place" });
		if (!first) return;
		const moved = withoutWhatHides({ issue: south, hiddenBy: first, state });
		expect(moved.scope).toBe("South span / Deck");
		expect(moved.search).toBe("bearing");
		expect(findWhatHides(south, moved)).toEqual({ cause: "search" });
	});

	test("shows an issue that several things hide in one step", () => {
		const { causes, next } = revealIssue(issue("I-124"), {
			scope: "South span",
			search: "handrail",
			conditions: { status: ["Open"], opened: ["last-30"] },
		});
		expect(causes.map(({ cause }) => cause)).toEqual([
			"place",
			"search",
			"filter",
			"filter",
		]);
		expect(ids(getMatches(next))).toContain("I-124");
	});

	test("a date range hides only the issues outside it", () => {
		// The filter holds a range, which is never equal to an issue's date.
		const state = { ...openInNorthSpan, conditions: { opened: ["last-7"] } };
		expect(findWhatHides(issue("I-101"), state)).toBeNull();
		const hiddenBy = findWhatHides(issue("I-103"), state);
		expect(hiddenBy?.cause === "filter" && hiddenBy.field.id).toBe("opened");
	});

	test("an issue that is shown is hidden by nothing", () => {
		expect(findWhatHides(issue("I-101"), openInNorthSpan)).toBeNull();
	});
});

test.describe("sort and places", () => {
	const north = getMatches({
		scope: "North span",
		search: "",
		conditions: {},
	});
	const sorted = (sortId: SortId) => ids(sortIssues(north, sortId));

	test("sorts a copy, and keeps ties in ID order", () => {
		// Open, then Closed, as the filter lists them.
		expect(sorted("status").slice(0, 8)).toEqual([
			"I-101",
			"I-103",
			"I-109",
			"I-110",
			"I-122",
			"I-126",
			"I-105",
			"I-106",
		]);
		expect(sorted("title")[0]).toBe("I-115");
		expect(ids(north)[0]).toBe("I-101");
	});

	test("numbers sort as numbers, and dates newest first", () => {
		// 76, 58, 42: as text, 9 would come first.
		expect(sorted("usersAffected").slice(0, 3)).toEqual([
			"I-107",
			"I-109",
			"I-101",
		]);
		expect(sorted("opened").slice(0, 3)).toEqual(["I-109", "I-101", "I-128"]);
		expect(sorted("highPriority").slice(0, 4)).toEqual([
			"I-101",
			"I-107",
			"I-109",
			"I-122",
		]);
	});

	test("every issue is in a part of a span", () => {
		const parts = places
			.map(({ path }) => path)
			.filter((path) => path.includes(" / "));
		for (const each of projectIssues) {
			expect(parts).toContain(getIssuePlace(each));
		}
	});
});
