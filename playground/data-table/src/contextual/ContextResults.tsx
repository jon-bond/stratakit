/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The issues in the current place. Built from the Filter bar page's own parts, so
// the quick filter, column filters, chips, counts and layouts share one state.
import * as React from "react";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { LayoutSwitch } from "../filters/ClashResults.tsx";
import {
	FilterButton,
	FilterChips,
	QuickFilter,
} from "../filters/FilterBar.tsx";
import { IssueFieldControl } from "../filters/IssueFieldControls.tsx";
import { IssueCards, IssueList } from "../filters/IssueItems.tsx";
import { IssueTable } from "../filters/IssueTable.tsx";
import { fixedTableRows } from "../filters/issueVariants.ts";
import { describeValues, getChosen } from "../filters/useCollectionFilters.ts";
import { countOf } from "../search/rows.tsx";
import { ColumnsTab, ShowAllColumns } from "./ColumnsTab.tsx";
import { explainNoMatches, sortIssues, sorts } from "./model.ts";
import { SettledStatus, TargetIcon } from "./shared.tsx";

import type { Layout } from "../filters/ClashResults.tsx";
import type { FilterTab } from "../filters/FilterBar.tsx";
import type { IssueColumnId } from "../filters/IssueTable.tsx";
import type { Issue } from "../filters/issues.ts";
import type {
	CollectionFilters,
	FilterField,
} from "../filters/useCollectionFilters.ts";
import type { CollectionState, SortId } from "./model.ts";

import appStyles from "../App.module.css";
import filterStyles from "../filters/filters.module.css";
import styles from "./contextual.module.css";

/** The count that every part of the page uses for the table. */
export const describeTableCount = (filters: CollectionFilters<Issue>) =>
	filters.total
		? `${filters.matches.length} of ${filters.total} issues in ${filters.scope}`
		: `0 issues in ${filters.scope}`;

/** As on the Filter bar page: the search for people has a tab of its own. */
export const contextFilterTabs: FilterTab[] = [
	{
		label: "Filter by",
		title: "Filter issues by",
		fieldIds: ["status", "opened", "highPriority"],
	},
	{
		label: "Assigned to",
		title: "Filter issues by assigned",
		fieldIds: ["assignee"],
	},
];

/** What the "Open only" switch sets. Its own state shows it, so it has no chip. */
export const openOnly = { fieldId: "status", value: "Open" };

export const renderContextField =
	(filters: CollectionFilters<Issue>) => (field: FilterField<Issue>) => (
		<IssueFieldControl field={field} filters={filters} />
	);

interface ContextResultsProps {
	/** The product's icon for its collection. A table, if it has none. */
	collectionIcon?: string;
	/** Collection whose matching records and conditions are displayed. */
	filters: CollectionFilters<Issue>;
	/** Field that orders all matching issues. */
	sort: SortId;
	/** Sets the ordering without changing which records match. */
	onSortChange: (sort: SortId) => void;
	/** Presentation of the current matches. */
	layout: Layout;
	/** Switches presentation while keeping collection state. */
	onLayoutChange: (layout: Layout) => void;
	/** Columns the table leaves out. Cards and the list have none. */
	hiddenColumns: IssueColumnId[];
	/** Sets the columns without changing filters or sort. */
	onHiddenColumnsChange: (hiddenColumns: IssueColumnId[]) => void;
	/** Heading focused after applying or undoing changes. */
	titleRef: React.RefObject<HTMLHeadingElement | null>;
	/** Shown above the issues after something else changed them. */
	notice?: React.ReactNode;
	/** Makes issues the target, with focus in the field. */
	onEditSearch: () => void;
	/** How many results the project has for the table's search. */
	projectCount: number;
	/** Copies the local query into project search on explicit request. */
	onCarry: () => void;
}

/** Displays the active search, editable conditions and sorted issues. */
export function ContextResults(props: ContextResultsProps) {
	const {
		filters,
		sort,
		onSortChange,
		layout,
		onLayoutChange,
		hiddenColumns,
		onHiddenColumnsChange,
		titleRef,
		notice,
		onEditSearch,
		projectCount,
		onCarry,
		collectionIcon,
	} = props;
	const titleId = React.useId();
	const filterButtonRef = React.useRef<HTMLButtonElement>(null);

	const { matches, total } = filters;
	const countText = describeTableCount(filters);
	const words = filters.search.trim();
	const renderField = renderContextField(filters);
	// The layouts read the matches, so sorting them here sorts every layout.
	const sortedMatches = React.useMemo(
		() => sortIssues(matches, sort),
		[matches, sort],
	);
	const sorted = { ...filters, matches: sortedMatches };
	// Cards and the list have no columns, so only the table gets this tab.
	const tableTabs: FilterTab[] = [
		...contextFilterTabs,
		{
			label: "Columns",
			title: "Show columns",
			fieldIds: [],
			content: (
				<ColumnsTab
					hiddenColumns={hiddenColumns}
					onHiddenColumnsChange={onHiddenColumnsChange}
				/>
			),
			action: hiddenColumns.length > 0 && (
				<ShowAllColumns onShowAll={() => onHiddenColumnsChange([])} />
			),
		},
	];

	return (
		<div className={filterStyles.results}>
			<div className={`${filterStyles.bar} ${styles.sectionBar}`}>
				<div className={filterStyles.titleLine}>
					<Typography
						ref={titleRef}
						id={titleId}
						tabIndex={-1}
						variant="subtitle-md"
						render={<h2 />}
						className={`${appStyles.heading} ${filterStyles.title} ${styles.iconTitle}`}
					>
						<TargetIcon target="issues" collectionIcon={collectionIcon} />
						Issue results
					</Typography>
					<Typography data-count="issues" className={filterStyles.countLine}>
						{countText}
					</Typography>
					<SettledStatus>{countText}</SettledStatus>
				</div>
				<div className={`${filterStyles.tools} ${filterStyles.toolsEnd}`}>
					<QuickFilter label="Open only" filters={filters} {...openOnly} />
					<TextField
						select
						label={<span className={appStyles.visuallyHidden}>Sort by</span>}
						value={sort}
						onChange={(event) => onSortChange(event.target.value as SortId)}
						className={styles.sort}
					>
						{sorts.map(({ id, label }) => (
							<MenuItem key={id} value={id}>
								Sort: {label}
							</MenuItem>
						))}
					</TextField>
					<FilterButton
						ref={filterButtonRef}
						noun="issues"
						filters={filters}
						countText={countText}
						renderField={renderField}
						tabs={layout === "table" ? tableTabs : contextFilterTabs}
					/>
					<LayoutSwitch
						labels="icons"
						value={layout}
						onChange={onLayoutChange}
					/>
				</div>
			</div>

			<FilterChips
				filters={filters}
				countText={countText}
				filterButtonRef={filterButtonRef}
				renderField={renderField}
				quickFilter={openOnly}
				// Stays in sight while the field shows another target's words.
				search={
					words
						? {
								words,
								onEdit: onEditSearch,
								onClear: () => {
									filters.setSearch("");
									titleRef.current?.focus();
								},
							}
						: undefined
				}
			/>

			{notice}

			{layout === "table" && total > 0 && (
				<IssueTable
					filters={sorted}
					labelledBy={titleId}
					countText={countText}
					hiddenColumns={hiddenColumns}
					maxRows={fixedTableRows}
				/>
			)}
			{layout === "cards" && matches.length > 0 && (
				<IssueCards
					filters={sorted}
					labelledBy={titleId}
					headingLevel={3}
					fieldNames
					markFiltered={false}
				/>
			)}
			{layout === "list" && matches.length > 0 && (
				<IssueList
					filters={sorted}
					labelledBy={titleId}
					fieldNames
					markFiltered={false}
				/>
			)}

			{matches.length === 0 && (
				<NoMatches
					filters={filters}
					projectCount={projectCount}
					onCarry={onCarry}
					onChanged={() => titleRef.current?.focus()}
				/>
			)}
		</div>
	);
}

// ----------------------------------------------------------------------------

interface NoMatchesProps {
	/** Collection whose matching records and conditions are displayed. */
	filters: CollectionFilters<Issue>;
	/** Number of matches offered by project search. */
	projectCount: number;
	/** Copies the local query into project search on explicit request. */
	onCarry: () => void;
	/** The button that was pressed is about to go. */
	onChanged: () => void;
}

/**
 * Says what hides the issues, and offers the smallest change that shows some.
 * Nothing here changes the place, and only a "Clear search" changes the search.
 */
function NoMatches(props: NoMatchesProps) {
	const { filters, projectCount, onCarry, onChanged } = props;
	const { scope, search, conditions } = filters;
	const state: CollectionState = { scope, search, conditions };
	const reason = explainNoMatches(state);
	const words = search.trim();
	const matching = words ? ` match “${words}”` : "";
	const results = (count: number) => countOf(count, "result", "results");

	let title: string;
	let text: string;
	let action: { label: string; run: () => void } | undefined;

	switch (reason.cause) {
		case "filter": {
			const { field, count } = reason;
			const values = describeValues(field, getChosen(conditions, field.id));
			title = words
				? `No issues match “${words}” with ${field.label}: ${values}.`
				: `No issues have ${field.label}: ${values} with your other filters.`;
			text = `${countOf(count, "issue matches", "issues match")} in ${scope} without ${field.label}. Removing it keeps your place${words ? " and search" : ""}.`;
			action = {
				label: `Remove ${field.label} · ${results(count)}`,
				run: () => filters.setValues(field.id, []),
			};
			break;
		}
		case "filters":
			title = `No issues${matching} with these filters.`;
			text = `${countOf(reason.count, "issue matches", "issues match")} in ${scope} without them. Clearing filters keeps your place${words ? " and search" : ""}.`;
			action = {
				label: `Clear filters · ${results(reason.count)}`,
				run: filters.clearConditions,
			};
			break;
		case "search":
			title = `No issues in ${scope} match “${words}”.`;
			text =
				"The search covers IDs and titles in this place, not the rest of the project.";
			action = {
				label: `Clear search · ${results(reason.count)}`,
				run: () => filters.setSearch(""),
			};
			break;
		case "both":
			title = `No issues in ${scope} match “${words}”.`;
			text = `Your filters hide every issue in ${scope} too, so clearing the search alone would still show none. Clearing both keeps your place.`;
			action = {
				label: `Clear search and filters · ${results(reason.count)}`,
				run: () => {
					filters.setSearch("");
					filters.clearConditions();
				},
			};
			break;
		case "place":
			title = `There are no issues in ${scope}.`;
			text = "Choose another place to see its issues.";
			break;
	}

	return (
		<div className={filterStyles.empty}>
			<Typography variant="subtitle-lg" render={<p />}>
				{title}
			</Typography>
			<Typography color="textSecondary">{text}</Typography>
			<div className={filterStyles.actions}>
				{action && (
					<Button
						onClick={() => {
							action.run();
							onChanged();
						}}
					>
						{action.label}
					</Button>
				)}
				{words && projectCount > 0 && (
					<Button variant="text" onClick={onCarry}>
						Search this project · {results(projectCount)}
					</Button>
				)}
			</div>
		</div>
	);
}
