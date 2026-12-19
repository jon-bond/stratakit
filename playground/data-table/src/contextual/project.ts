/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The issues of the Filters pages, in the places and beside the documents of the
// Search dialog's project.
import { issues, matchesIssue } from "../filters/issues.ts";
import {
	documents,
	findPlaceFor,
	isInPlace,
	matchesName,
	places,
} from "../search/project.ts";

import type { Issue } from "../filters/issues.ts";
import type { Place, ProjectDocument } from "../search/project.ts";

export const projectIssues = issues;

/** Fictional. The shared issues have no place, so it is looked up here. */
const issuePlaces: Record<string, string> = {
	"I-101": "North span / Deck",
	"I-102": "South span / Pier 4",
	"I-103": "North span / Pier 3",
	"I-104": "South span / Pier 4",
	"I-105": "North span / Pier 3",
	"I-106": "North span / Abutment",
	"I-107": "North span / Pier 3",
	"I-108": "North span / Abutment",
	"I-109": "North span / Abutment",
	"I-110": "North span / Pier 3",
	"I-111": "South span / Pier 4",
	"I-112": "South span / Deck",
	"I-113": "South span / Deck",
	"I-114": "South span / Abutment",
	"I-115": "North span / Deck",
	"I-116": "South span / Abutment",
	"I-117": "South span / Deck",
	"I-118": "South span / Deck",
	"I-119": "North span / Abutment",
	"I-120": "South span / Deck",
	"I-121": "South span / Deck",
	"I-122": "North span / Deck",
	"I-123": "South span / Pier 4",
	"I-124": "North span / Deck",
	"I-125": "South span / Abutment",
	"I-126": "North span / Pier 3",
	"I-127": "South span / Abutment",
	"I-128": "North span / Deck",
	"I-129": "South span / Abutment",
	"I-130": "South span / Abutment",
};

const wholeProject = places[0].path;

/** An issue with no place of its own belongs to the whole bridge. */
export const getIssuePlace = (issue: Issue) =>
	issuePlaces[issue.id] ?? wholeProject;

const withSpan = (issue: Issue) => ({ span: getIssuePlace(issue) });

export const isIssueInPlace = (issue: Issue, path: string) =>
	isInPlace(withSpan(issue), path);

/** Moves up from a place, only as far as it takes to hold every issue. */
export const findPlaceForIssues = (found: Issue[], from: string) =>
	findPlaceFor(found.map(withSpan), from);

/** Everything in the project that matches the words. With no words, everything. */
export function findInProject(words: string) {
	return {
		places: places.filter((place) => matchesName(place, words)),
		issues: words
			? projectIssues.filter((issue) => matchesIssue(issue, words))
			: projectIssues,
		documents: documents.filter((document) => matchesName(document, words)),
	};
}

/** Anything the project's results can list. */
export type Item =
	| { kind: "place"; place: Place }
	| { kind: "issue"; issue: Issue }
	| { kind: "document"; document: ProjectDocument };

/** Unique, unlike names: two places are called Deck. */
export function getItemKey(item: Item) {
	switch (item.kind) {
		case "place":
			return `place:${item.place.path}`;
		case "issue":
			return `issue:${item.issue.id}`;
		case "document":
			return `document:${item.document.name}`;
	}
}
