/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// What the search can find. Apart from the Filters data on purpose: that has no
// documents, and keeps South span empty to show an empty place.
import { matchesClash } from "../filters/clashes.ts";

import type { Clash } from "../filters/clashes.ts";
import type {
	Conditions,
	FilterField,
} from "../filters/useCollectionFilters.ts";

export const projectName = "Bridge Renewal Project";

const bridge = "Riverside bridge";
const separator = " / ";

// ----------------------------------------------------------------------------

/** Fictional data. */
export const projectClashes: Clash[] = (
	[
		["C-101", "Drain pipe / Beam 12", "Open", "Clearance", "North span / Deck"],
		[
			"C-102",
			"Rebar / Deck slab",
			"Resolved",
			"Collision",
			"North span / Deck",
		],
		["C-103", "Cable tray / Duct", "New", "Collision", "North span / Deck"],
		[
			"C-104",
			"Cable tray / Pier 3",
			"Open",
			"Collision",
			"North span / Pier 3",
		],
		[
			"C-105",
			"Handrail / Light pole",
			"Resolved",
			"Clearance",
			"North span / Abutment",
		],
		[
			"C-106",
			"Drain pipe / Bearing",
			"New",
			"Clearance",
			"North span / Pier 3",
		],
		["C-107", "Duct / Beam 09", "Open", "Clearance", "North span / Deck"],
		[
			"C-108",
			"Expansion joint / Duct",
			"Resolved",
			"Collision",
			"North span / Abutment",
		],
		["C-201", "Drain pipe / Beam 21", "Open", "Clearance", "South span / Deck"],
		["C-202", "Cable tray / Beam 22", "New", "Collision", "South span / Deck"],
		["C-203", "Duct / Parapet", "Resolved", "Clearance", "South span / Deck"],
		["C-204", "Rebar / Pier 4", "Resolved", "Collision", "South span / Pier 4"],
		[
			"C-205",
			"Handrail / Wing wall",
			"Open",
			"Clearance",
			"South span / Abutment",
		],
		[
			"C-206",
			"Expansion joint / Bearing",
			"Resolved",
			"Collision",
			"South span / Abutment",
		],
	] as const
).map(([id, elements, status, type, span]) => ({
	id,
	elements,
	status,
	type,
	span,
}));

// ----------------------------------------------------------------------------

export interface Place {
	/** Its name and the places it is in, such as "North span / Deck". */
	path: string;
	name: string;
	/** The places it is in, from the top. */
	where: string;
}

export const places: Place[] = [
	bridge,
	"North span",
	"North span / Deck",
	"North span / Pier 3",
	"North span / Abutment",
	"South span",
	"South span / Deck",
	"South span / Pier 4",
	"South span / Abutment",
].map((path) => {
	const names = path === bridge ? [bridge] : [bridge, ...path.split(separator)];
	return {
		path,
		name: names[names.length - 1],
		where: names.slice(0, -1).join(separator),
	};
});

/** All that matters for a place is the span, so issues can use these too. */
type InSpan = Pick<Clash, "span">;

/** The whole bridge holds every record, and a span holds those in its parts. */
export const isInPlace = (record: InSpan, path: string) =>
	path === bridge ||
	record.span === path ||
	record.span.startsWith(path + separator);

/** Moves up from a place, only as far as it takes to hold every record. */
export function findPlaceFor(records: InSpan[], from: string) {
	let path = from;
	while (!records.every((record) => isInPlace(record, path))) {
		path = path.includes(separator)
			? path.slice(0, path.lastIndexOf(separator))
			: bridge;
	}
	return path;
}

// ----------------------------------------------------------------------------

/** Fictional data. */
export interface ProjectDocument {
	name: string;
	fileType: "DGN" | "PDF";
	folder: "Drawings" | "Reports";
}

export const documents: ProjectDocument[] = [
	{ name: "Bearing schedule.pdf", fileType: "PDF", folder: "Reports" },
	{ name: "Deck slab details.pdf", fileType: "PDF", folder: "Drawings" },
	{ name: "Drainage plan.dgn", fileType: "DGN", folder: "Drawings" },
	{ name: "Drain pipe sections.pdf", fileType: "PDF", folder: "Drawings" },
	{ name: "Drain pipe loads.pdf", fileType: "PDF", folder: "Reports" },
	{ name: "General arrangement.dgn", fileType: "DGN", folder: "Drawings" },
];

export const documentFields: FilterField<ProjectDocument>[] = [
	{
		id: "fileType",
		label: "File type",
		values: ["DGN", "PDF"],
		getValue: (document) => document.fileType,
	},
	{
		id: "folder",
		label: "Folder",
		values: ["Drawings", "Reports"],
		getValue: (document) => document.folder,
	},
];

export const matchesName = (item: { name: string }, search: string) =>
	item.name.toLowerCase().includes(search.toLowerCase());

/** Everything in the project that matches the words. With no words, everything. */
export function findInProject(words: string) {
	return {
		places: places.filter((place) => matchesName(place, words)),
		clashes: words
			? projectClashes.filter((clash) => matchesClash(clash, words))
			: projectClashes,
		documents: documents.filter((document) => matchesName(document, words)),
	};
}

// ----------------------------------------------------------------------------

/** A named set of table filters. It doesn't hold a place. */
export interface SavedView {
	name: string;
	conditions: Conditions;
}

export const savedViews: SavedView[] = [
	{
		name: "Open clearance",
		conditions: { status: ["Open"], type: ["Clearance"] },
	},
	{
		name: "New collisions",
		conditions: { status: ["New"], type: ["Collision"] },
	},
];

// ----------------------------------------------------------------------------

/** Anything the search can open. */
export type Item =
	| { kind: "place"; place: Place }
	| { kind: "clash"; clash: Clash }
	| { kind: "document"; document: ProjectDocument }
	| { kind: "view"; view: SavedView };

/** Unique, unlike names: two places are called Deck. */
export function getItemKey(item: Item) {
	switch (item.kind) {
		case "place":
			return `place:${item.place.path}`;
		case "clash":
			return `clash:${item.clash.id}`;
		case "document":
			return `document:${item.document.name}`;
		case "view":
			return `view:${item.view.name}`;
	}
}

const recentKeys = [
	"clash:C-102",
	"place:South span / Deck",
	"document:Deck slab details.pdf",
	"clash:C-201",
	"place:North span / Pier 3",
];

const allItems: Item[] = [
	...places.map((place) => ({ kind: "place" as const, place })),
	...projectClashes.map((clash) => ({ kind: "clash" as const, clash })),
	...documents.map((document) => ({ kind: "document" as const, document })),
];

export const initialRecent: Item[] = recentKeys.flatMap((key) =>
	allItems.filter((item) => getItemKey(item) === key),
);

/** Puts an item first, and keeps the list as long as it started. */
export const addRecent = (recent: Item[], item: Item) =>
	[
		item,
		...recent.filter((other) => getItemKey(other) !== getItemKey(item)),
	].slice(0, recentKeys.length);
