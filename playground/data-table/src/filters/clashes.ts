/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import type { FilterField } from "./useCollectionFilters.ts";

/** Fictional data. */
export interface Clash {
	id: string;
	elements: string;
	status: "New" | "Open" | "Resolved";
	type: "Clearance" | "Collision";
	/** The part of the bridge the clash is in. */
	span: string;
}

export const clashes: Clash[] = (
	[
		["C-101", "Drain pipe / Beam 12", "Open", "Clearance"],
		["C-102", "Rebar / Deck slab", "Resolved", "Collision"],
		["C-103", "Cable tray / Duct", "New", "Collision"],
		["C-104", "Cable tray / Pier 3", "Open", "Collision"],
		["C-105", "Handrail / Light pole", "Resolved", "Clearance"],
		["C-106", "Drain pipe / Bearing", "New", "Clearance"],
		["C-107", "Duct / Beam 09", "Open", "Clearance"],
		["C-108", "Expansion joint / Duct", "Resolved", "Collision"],
	] as const
).map(([id, elements, status, type]) => ({
	id,
	elements,
	status,
	type,
	span: "North span",
}));

/** South span has no clashes, to show an empty scope. */
export const spans = ["North span", "South span"];

export const clashFields: FilterField<Clash>[] = [
	{
		id: "status",
		label: "Status",
		values: ["New", "Open", "Resolved"],
		getValue: (clash) => clash.status,
	},
	{
		id: "type",
		label: "Type",
		values: ["Clearance", "Collision"],
		getValue: (clash) => clash.type,
	},
];

export const isInSpan = (clash: Clash, span: string) => clash.span === span;

/** IDs match from the start, and element names match anywhere. */
export function matchesClash(clash: Clash, search: string) {
	const text = search.toLowerCase();
	return (
		clash.id.toLowerCase().startsWith(text) ||
		clash.elements.toLowerCase().includes(text)
	);
}
