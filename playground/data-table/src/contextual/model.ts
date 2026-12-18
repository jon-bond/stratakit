/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// What the one search field knows, apart from the page. No React and no styles,
// so the tests can run it without a browser.
import { clashFields, matchesClash } from "../filters/clashes.ts";
import {
	applyConditions,
	describeValues,
	withValues,
} from "../filters/useCollectionFilters.ts";
import {
	findInProject,
	findPlaceFor,
	isInPlace,
	matchesName,
	places,
	projectClashes,
} from "../search/project.ts";

import type { Clash } from "../filters/clashes.ts";
import type {
	Conditions,
	FilterField,
} from "../filters/useCollectionFilters.ts";
import type { Place } from "../search/project.ts";

// ----------------------------------------------------------------------------
// Targets

/** What the next search covers. */
export type Target = "project" | "places" | "clashes";

/** A target that belongs to a section of the page. The project has no section. */
export type LocalTarget = Exclude<Target, "project">;

export const targetLabels: Record<Target, string> = {
	project: "Project",
	places: "Places",
	clashes: "Clashes",
};

export const targetOrder: Target[] = ["clashes", "places", "project"];

export interface SearchState {
	target: Target;
	/** The section that was used last, which ⌘F and Escape go back to. */
	local: LocalTarget;
	/**
	 * The words for the project and for places. The words for clashes aren't
	 * here: they are the table's own search, so there is only ever one copy.
	 */
	texts: { project: string; places: string };
	/** The project result that is being previewed, by its key. */
	previewKey: string | null;
}

export const initialSearchState: SearchState = {
	target: "clashes",
	local: "clashes",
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

/** Fictional names. The shared clashes have no assignee, so it is looked up here. */
const assignees: Record<string, string> = {
	"C-101": "Jane Doe",
	"C-102": "Hugo Adler",
	"C-103": "Lena Fofana",
	"C-104": "Jane Doe",
	"C-105": "Olga Adler",
	"C-106": "Hugo Adler",
	"C-107": "Lena Fofana",
	"C-108": "Janet Dorsey",
	"C-201": "Olga Adler",
	"C-202": "Jane Doe",
	"C-203": "Hugo Adler",
	"C-204": "Lena Fofana",
	"C-205": "Janet Dorsey",
	"C-206": "Olga Adler",
};

export const getAssignee = (clash: Clash) => assignees[clash.id] ?? "No one";

export const assigneeFieldId = "assignee";

export const collectionFields: FilterField<Clash>[] = [
	...clashFields,
	{
		id: assigneeFieldId,
		label: "Assigned to",
		values: [...new Set(Object.values(assignees))].sort(),
		getValue: getAssignee,
	},
];

/** Everything that decides which clashes the table shows. */
export interface CollectionState {
	/** The place. */
	scope: string;
	search: string;
	conditions: Conditions;
}

const inPlace = (path: string) =>
	projectClashes.filter((clash) => isInPlace(clash, path));

const searchIn = (clashes: Clash[], search: string) => {
	const words = search.trim();
	return words
		? clashes.filter((clash) => matchesClash(clash, words))
		: clashes;
};

const filterBy = (clashes: Clash[], conditions: Conditions) =>
	applyConditions({ records: clashes, fields: collectionFields, conditions });

/** The clashes the table shows. The same rule as `useCollectionFilters`. */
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

/** How many places, clashes and documents the project has for the words. */
export function countInProject(
	words: string,
	/** The ticks on the project's clashes, so an offer counts what will be listed. */
	draft: Conditions = {},
) {
	if (!words) return 0;
	const found = findInProject(words);
	return (
		found.places.length +
		filterBy(found.clashes, draft).length +
		found.documents.length
	);
}

// ----------------------------------------------------------------------------
// Why something isn't shown

export type NoMatches =
	/** Taking one filter off is enough. */
	| { cause: "filter"; field: FilterField<Clash>; count: number }
	/** No single filter is to blame, but together they hide what the search finds. */
	| { cause: "filters"; count: number }
	/** The search finds nothing in this place, whatever the filters. */
	| { cause: "search"; count: number }
	/** The search finds nothing here, and the filters alone hide everything too. */
	| { cause: "both"; count: number }
	| { cause: "place" };

/** Why the table is empty, and how many clashes the smallest change gives back. */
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
	for (const field of collectionFields) {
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
	| { cause: "filter"; field: FilterField<Clash> };

/** The first thing that keeps a clash out of the table, or null when it is there. */
export function findWhatHides(
	clash: Clash,
	state: CollectionState,
): HiddenBy | null {
	if (!isInPlace(clash, state.scope)) return { cause: "place" };
	if (!searchIn([clash], state.search).length) return { cause: "search" };
	const field = collectionFields.find(
		({ id, getValue }) =>
			state.conditions[id] && !state.conditions[id].includes(getValue(clash)),
	);
	return field ? { cause: "filter", field } : null;
}

/** The state with the one thing that hides a clash taken away. */
export function withoutWhatHides(opts: {
	clash: Clash;
	hiddenBy: HiddenBy;
	state: CollectionState;
}): CollectionState {
	const { clash, hiddenBy, state } = opts;
	switch (hiddenBy.cause) {
		case "place":
			return { ...state, scope: clash.span };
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
 * Everything that keeps a clash out of the table, in the order it is found, and
 * the state with all of it taken away. Taking away only the first could leave a
 * table that still doesn't have the clash.
 */
export function revealClash(clash: Clash, state: CollectionState) {
	const causes: HiddenBy[] = [];
	let next = state;
	for (
		let hiddenBy = findWhatHides(clash, next);
		hiddenBy;
		hiddenBy = findWhatHides(clash, next)
	) {
		causes.push(hiddenBy);
		next = withoutWhatHides({ clash, hiddenBy, state: next });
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
	matches: Clash[];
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
	const matches = filterBy(findInProject(words).clashes, draft);
	const next: CollectionState = {
		scope: matches.length
			? findPlaceFor(matches, current.scope)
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
		...collectionFields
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

export const sorts = [
	{ id: "id", label: "ID", getValue: (clash: Clash) => clash.id },
	{
		id: "elements",
		label: "Element pair",
		getValue: (clash: Clash) => clash.elements,
	},
	{
		id: "status",
		label: "Status",
		// In the order the filter lists them, not by letter.
		getValue: (clash: Clash) =>
			String(clashFields[0].values.indexOf(clash.status)),
	},
	{ id: "assignee", label: "Assigned to", getValue: getAssignee },
] as const;

export type SortId = (typeof sorts)[number]["id"];

/** A new list. Clashes that tie stay in ID order. */
export function sortClashes(clashes: Clash[], sortId: SortId) {
	const sort = sorts.find(({ id }) => id === sortId) ?? sorts[0];
	return [...clashes].sort(
		(a, b) =>
			sort.getValue(a).localeCompare(sort.getValue(b)) ||
			a.id.localeCompare(b.id),
	);
}
