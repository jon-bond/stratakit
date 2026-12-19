/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { sorts } from "../contextual/model.ts";

import type { IssueColumnId } from "../filters/IssueTable.tsx";
import type { Issue } from "../filters/issues.ts";
import type {
	CollectionFilters,
	Conditions,
} from "../filters/useCollectionFilters.ts";

export type Filters = CollectionFilters<Issue>;
export type Column = Exclude<IssueColumnId, "highPriority">;
export const columns = sorts.filter(
	(sort): sort is typeof sort & { id: Column } => sort.id !== "highPriority",
);

export function column(id: Column) {
	return columns.find((item) => item.id === id) ?? columns[0];
}

export interface Order {
	id: Column;
	desc: boolean;
}

export function defaultOrder(id: Column): Order {
	return { id, desc: id === "usersAffected" || id === "opened" };
}

/** Contextual search comparators already put newest dates and largest counts first. */
export function orderIssues(issues: Issue[], order: Order[]) {
	return issues.toSorted((a, b) => {
		for (const { id, desc } of order) {
			const comparison = column(id).compare(a, b);
			if (comparison)
				return desc === defaultOrder(id).desc ? comparison : -comparison;
		}
		return a.id.localeCompare(b.id);
	});
}

export interface View {
	search: string;
	conditions: Conditions;
	order: Order[];
	hidden: Column[];
}

export const initialView: View = {
	search: "",
	conditions: { status: ["Closed"] },
	order: [defaultOrder("usersAffected")],
	hidden: [],
};
