/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Knows nothing about tables on purpose: every layout reads the same filters.
import * as React from "react";

export interface FilterField<T> {
	id: string;
	label: string;
	/** In the order they are listed and named. */
	values: string[];
	getValue: (record: T) => string;
	/**
	 * What kind of control the field needs. A field with no kind is a plain list
	 * of values. Every kind stores its condition as strings, so `Conditions`
	 * stays the same shape.
	 */
	kind?: "list" | "assignee" | "date" | "tri-state";
	/** Replaces "any chosen value equals `getValue`", such as for date ranges. */
	matches?: (record: T, chosen: string[]) => boolean;
	/** Replaces the list in `describeValues`, for fields with too many values. */
	describe?: (chosen: string[]) => string;
}

/** Records that match every field that has a condition. Pure. */
export function applyConditions<T>(opts: {
	records: T[];
	fields: FilterField<T>[];
	conditions: Conditions;
}) {
	const { records, fields, conditions } = opts;
	return records.filter((record) =>
		fields.every((field) => {
			const chosen = conditions[field.id];
			if (!chosen?.length) return true;
			return field.matches
				? field.matches(record, chosen)
				: chosen.includes(field.getValue(record));
		}),
	);
}

/** Chosen values by field ID. A field with no values has no entry. */
export type Conditions = Record<string, string[]>;

interface UseCollectionFiltersOptions<T> {
	records: T[];
	fields: FilterField<T>[];
	matchesSearch: (record: T, search: string) => boolean;
	isInScope: (record: T, scope: string) => boolean;
	initialScope: string;
	initialSearch?: string;
	initialConditions?: Conditions;
}

export type CollectionFilters<T> = ReturnType<typeof useCollectionFilters<T>>;

/**
 * Holds the scope, search and conditions for one set of records.
 *
 * A record has to be in the scope, match the search, and match every field that
 * has a condition. Within a field, any chosen value will do.
 */
export function useCollectionFilters<T>(
	options: UseCollectionFiltersOptions<T>,
) {
	const {
		records,
		fields,
		matchesSearch,
		isInScope,
		initialScope,
		initialSearch = "",
		initialConditions = {},
	} = options;

	const [scope, setScope] = React.useState(initialScope);
	const [search, setSearch] = React.useState(initialSearch);
	const [conditions, setConditions] = React.useState(initialConditions);

	const inScope = React.useMemo(
		() => records.filter((record) => isInScope(record, scope)),
		[records, isInScope, scope],
	);

	const matches = React.useMemo(() => {
		const text = search.trim();
		return applyConditions({
			records: text
				? inScope.filter((record) => matchesSearch(record, text))
				: inScope,
			fields,
			conditions,
		});
	}, [inScope, search, matchesSearch, fields, conditions]);

	const setValues = (fieldId: string, values: string[]) =>
		setConditions((old) => {
			const { [fieldId]: _, ...rest } = old;
			return values.length ? { ...rest, [fieldId]: values } : rest;
		});

	const toggleValue = (opts: { fieldId: string; value: string }) => {
		const { fieldId, value } = opts;
		const chosen = conditions[fieldId] ?? [];
		setValues(
			fieldId,
			chosen.includes(value)
				? chosen.filter((other) => other !== value)
				: [...chosen, value],
		);
	};

	return {
		fields,
		scope,
		/** Only for whatever sets the scope. Filter controls must never call it. */
		setScope,
		search,
		setSearch,
		conditions,
		setValues,
		toggleValue,
		/** Replaces every condition at once, such as with those of a saved view. */
		setConditions,
		/** Leaves the search and the scope alone. */
		clearConditions: () => setConditions({}),
		clearSearchAndConditions: () => {
			setSearch("");
			setConditions({});
		},
		matches,
		/** How many records the scope has, filtered or not. */
		total: inScope.length,
	};
}

const listFormatter = new Intl.ListFormat("en-GB", { type: "disjunction" });

/** For example "New or Open", in the field's own order. */
export function describeValues<T>(field: FilterField<T>, chosen: string[]) {
	if (field.describe) return chosen.length ? field.describe(chosen) : "Any";
	return chosen.length
		? listFormatter.format(
				field.values.filter((value) => chosen.includes(value)),
			)
		: "Any";
}
