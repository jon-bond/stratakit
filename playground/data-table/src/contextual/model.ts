/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// What the one search field knows, apart from the page. No React and no styles,
// so the tests can run it without a browser.
import {
	describeAccount,
	getAccount,
	issueFields,
	matchesIssue,
	statuses,
} from "../filters/issues.ts";
import {
	applyConditions,
	describeValues,
	withValues,
} from "../filters/useCollectionFilters.ts";
import { matchesName, places } from "../search/project.ts";
import {
	findInProject,
	findPlaceForIssues,
	getIssuePlace,
	isIssueInPlace,
	projectIssues,
} from "./project.ts";

import type { IssueColumnId } from "../filters/IssueTable.tsx";
import type { Issue } from "../filters/issues.ts";
import type {
	Conditions,
	FilterField,
} from "../filters/useCollectionFilters.ts";
import type { Place } from "../search/project.ts";

// ----------------------------------------------------------------------------
// Targets

/** What the next search covers. */
export type Target = "project" | "places" | "issues";

/** A target that belongs to a section of the page. The project has no section. */
export type LocalTarget = Exclude<Target, "project">;

export const targetLabels: Record<Target, string> = {
	project: "Project",
	places: "Places",
	issues: "Issues",
};

export const targetOrder: Target[] = ["issues", "places", "project"];

export interface SearchState {
	target: Target;
	/** The section that was used last, which ⌘F and Escape go back to. */
	local: LocalTarget;
	/**
	 * The words for the project and for places. The words for issues aren't
	 * here: they are the table's own search, so there is only ever one copy.
	 */
	texts: { project: string; places: string };
	/** The project result that is being previewed, by its key. */
	previewKey: string | null;
}

export const initialSearchState: SearchState = {
	target: "issues",
	local: "issues",
	texts: { project: "", places: "" },
	previewKey: null,
};

export type SearchAction =
	/** A click or focus in a section, or a choice in the picker. */
	| { type: "target"; target: Target }
	/** Escape, or "Back to table". */
	| { type: "back" }
	| { type: "text"; target: "project" | "places"; text: string }
	/** The only way words move from one target to another. */
	| { type: "carry"; words: string }
	| { type: "preview"; key: string | null };

/**
 * Changing the target changes nothing else. Words change only when someone
 * types them, or asks for them to be carried to the project.
 */
export function searchReducer(
	state: SearchState,
	action: SearchAction,
): SearchState {
	switch (action.type) {
		case "target": {
			if (action.target === state.target) return state;
			return {
				...state,
				target: action.target,
				local: action.target === "project" ? state.local : action.target,
			};
		}
		case "back":
			return state.target === "project"
				? { ...state, target: state.local }
				: state;
		case "text":
			return {
				...state,
				texts: { ...state.texts, [action.target]: action.text },
				// What was previewed may not be a result of the new words.
				previewKey: action.target === "project" ? null : state.previewKey,
			};
		case "carry":
			return {
				...state,
				target: "project",
				texts: { ...state.texts, project: action.words },
				previewKey: null,
			};
		case "preview":
			return { ...state, previewKey: action.key };
	}
}

// ----------------------------------------------------------------------------
// The collection

/** The name and the login, as duplicate names are told apart by login. */
export function getAssignee(issue: Issue) {
	const account = getAccount(issue.assignee);
	return account ? describeAccount(account) : issue.assignee;
}

/** Everything that decides which issues the table shows. */
export interface CollectionState {
	/** The place. */
	scope: string;
	search: string;
	conditions: Conditions;
}

const inPlace = (path: string) =>
	projectIssues.filter((issue) => isIssueInPlace(issue, path));

const searchIn = (issues: Issue[], search: string) => {
	const words = search.trim();
	return words ? issues.filter((issue) => matchesIssue(issue, words)) : issues;
};

const filterBy = (issues: Issue[], conditions: Conditions) =>
	applyConditions({ records: issues, fields: issueFields, conditions });

/** The issues the table shows. The same rule as `useCollectionFilters`. */
export const getMatches = (state: CollectionState) =>
	filterBy(searchIn(inPlace(state.scope), state.search), state.conditions);

/** What a place would show with the search and filters as they are. */
export function countInPlace(path: string, state: CollectionState) {
	return {
		matching: getMatches({ ...state, scope: path }).length,
		total: inPlace(path).length,
	};
}

/** Places whose name has the words. With no words, every place. */
export const findPlaces = (words: string): Place[] =>
	words ? places.filter((place) => matchesName(place, words)) : places;

/** How far down the tree a place is. The bridge is 0. */
export const getDepth = (place: Place) =>
	place.where ? place.where.split(" / ").length : 0;

/** How many places, issues and documents the project has for the words. */
export function countInProject(
	words: string,
	/** The ticks on the project's issues, so an offer counts what will be listed. */
	draft: Conditions = {},
) {
	if (!words) return 0;
	const found = findInProject(words);
	return (
		found.places.length +
		filterBy(found.issues, draft).length +
		found.documents.length
	);
}

// ----------------------------------------------------------------------------
// Why something isn't shown

export type NoMatches =
	/** Taking one filter off is enough. */
	| { cause: "filter"; field: FilterField<Issue>; count: number }
	/** No single filter is to blame, but together they hide what the search finds. */
	| { cause: "filters"; count: number }
	/** The search finds nothing in this place, whatever the filters. */
	| { cause: "search"; count: number }
	/** The search finds nothing here, and the filters alone hide everything too. */
	| { cause: "both"; count: number }
	| { cause: "place" };

/** Why the table is empty, and how many issues the smallest change gives back. */
export function explainNoMatches(state: CollectionState): NoMatches {
	const here = inPlace(state.scope);
	if (!here.length) return { cause: "place" };
	const searched = searchIn(here, state.search);
	if (!searched.length) {
		const count = filterBy(here, state.conditions).length;
		// Never offers a change that would still show nothing.
		return count
			? { cause: "search", count }
			: { cause: "both", count: here.length };
	}
	for (const field of issueFields) {
		if (!state.conditions[field.id]) continue;
		const count = filterBy(
			searched,
			withValues({
				conditions: state.conditions,
				fieldId: field.id,
				values: [],
			}),
		).length;
		if (count) return { cause: "filter", field, count };
	}
	return { cause: "filters", count: searched.length };
}

export type HiddenBy =
	| { cause: "place" }
	| { cause: "search" }
	| { cause: "filter"; field: FilterField<Issue> };

/** The first thing that keeps an issue out of the table, or null when it is there. */
export function findWhatHides(
	issue: Issue,
	state: CollectionState,
): HiddenBy | null {
	if (!isIssueInPlace(issue, state.scope)) return { cause: "place" };
	if (!searchIn([issue], state.search).length) return { cause: "search" };
	// The table's own rule, one field at a time: a date isn't matched by value.
	const field = issueFields.find(
		({ id }) =>
			state.conditions[id] &&
			!filterBy([issue], { [id]: state.conditions[id] }).length,
	);
	return field ? { cause: "filter", field } : null;
}

/** The state with the one thing that hides an issue taken away. */
export function withoutWhatHides(opts: {
	issue: Issue;
	hiddenBy: HiddenBy;
	state: CollectionState;
}): CollectionState {
	const { issue, hiddenBy, state } = opts;
	switch (hiddenBy.cause) {
		case "place":
			return { ...state, scope: getIssuePlace(issue) };
		case "search":
			return { ...state, search: "" };
		case "filter":
			return {
				...state,
				conditions: withValues({
					conditions: state.conditions,
					fieldId: hiddenBy.field.id,
					values: [],
				}),
			};
	}
}

/**
 * Everything that keeps an issue out of the table, in the order it is found, and
 * the state with all of it taken away. Taking away only the first could leave a
 * table that still doesn't have the issue.
 */
export function revealIssue(issue: Issue, state: CollectionState) {
	const causes: HiddenBy[] = [];
	let next = state;
	for (
		let hiddenBy = findWhatHides(issue, next);
		hiddenBy;
		hiddenBy = findWhatHides(issue, next)
	) {
		causes.push(hiddenBy);
		next = withoutWhatHides({ issue, hiddenBy, state: next });
	}
	return { causes, next };
}

// ----------------------------------------------------------------------------
// From the project to the table

export interface TransferLine {
	label: string;
	from: string;
	to: string;
	changed: boolean;
}

export interface Transfer {
	next: CollectionState;
	matches: Issue[];
	lines: TransferLine[];
}

/**
 * What "Show in table" would do: the place moves up only as far as it takes to
 * hold every match, and the search and filters are replaced by the draft's.
 */
export function planTransfer(opts: {
	words: string;
	draft: Conditions;
	current: CollectionState;
}): Transfer {
	const { words, draft, current } = opts;
	const matches = filterBy(findInProject(words).issues, draft);
	const next: CollectionState = {
		scope: matches.length
			? findPlaceForIssues(matches, current.scope)
			: current.scope,
		search: words,
		conditions: draft,
	};
	return { next, matches, lines: compareStates(current, next) };
}

/** The place, the search, then every field that has a filter before or after. */
export function compareStates(
	before: CollectionState,
	after: CollectionState,
): TransferLine[] {
	const line = (label: string, from: string, to: string): TransferLine => ({
		label,
		from,
		to,
		changed: from !== to,
	});
	return [
		line("Place", before.scope, after.scope),
		line(
			"Search",
			before.search.trim() || "None",
			after.search.trim() || "None",
		),
		...issueFields
			.filter(({ id }) => before.conditions[id] || after.conditions[id])
			.map((field) =>
				line(
					field.label,
					describeValues(field, before.conditions[field.id] ?? []),
					describeValues(field, after.conditions[field.id] ?? []),
				),
			),
	];
}

const listFormatter = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** For example "Place and search changed." Says so when nothing did. */
export function describeChanges(lines: TransferLine[]) {
	const changed = lines.filter((line) => line.changed);
	if (!changed.length) return "Nothing changed.";
	const [place, search, ...fields] = lines;
	const names = [
		place.changed && "place",
		search.changed && "search",
		fields.some((field) => field.changed) && "filters",
	].filter((name) => typeof name === "string");
	const text = listFormatter.format(names);
	return `${text[0].toUpperCase()}${text.slice(1)} changed.`;
}

// ----------------------------------------------------------------------------
// Sort

export type SortId = IssueColumnId;

interface Sort {
	id: SortId;
	label: string;
	compare: (a: Issue, b: Issue) => number;
}

/** One for each column. What needs attention first comes first. */
export const sorts: Sort[] = [
	{ id: "id", label: "ID", compare: (a, b) => a.id.localeCompare(b.id) },
	{
		id: "title",
		label: "Title",
		compare: (a, b) => a.title.localeCompare(b.title),
	},
	{
		id: "status",
		label: "Status",
		// In the order the filter lists them, not by letter.
		compare: (a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status),
	},
	{
		id: "assignee",
		label: "Assigned to",
		// By name, as the column shows. The records hold account IDs.
		compare: (a, b) => getAssignee(a).localeCompare(getAssignee(b)),
	},
	{
		id: "opened",
		label: "Open date",
		// Newest first. ISO dates compare as text.
		compare: (a, b) => b.opened.localeCompare(a.opened),
	},
	{
		id: "usersAffected",
		label: "Users affected",
		// Most first.
		compare: (a, b) => b.usersAffected - a.usersAffected,
	},
	{
		id: "highPriority",
		label: "High priority",
		compare: (a, b) => Number(b.highPriority) - Number(a.highPriority),
	},
];

/** A new list. Issues that tie stay in ID order. */
export function sortIssues(issues: Issue[], sortId: SortId) {
	const sort = sorts.find(({ id }) => id === sortId) ?? sorts[0];
	return [...issues].sort(
		(a, b) => sort.compare(a, b) || a.id.localeCompare(b.id),
	);
}
