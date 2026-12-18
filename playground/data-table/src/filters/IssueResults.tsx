/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ApplyScope } from "./ApplyScope.tsx";
import { LayoutSwitch } from "./ClashResults.tsx";
import { FilterButton, FilterChips, SearchField } from "./FilterBar.tsx";
import { IssueFieldControl } from "./IssueFieldControls.tsx";
import { IssueCards, IssueList } from "./IssueItems.tsx";
import { IssueTable } from "./IssueTable.tsx";
import {
	isInIssueScope,
	issueFields,
	issueScope,
	issues,
	matchesIssue,
} from "./issues.ts";
import { fixedTableRows } from "./issueVariants.ts";
import { useCollectionFilters } from "./useCollectionFilters.ts";

import type { Layout } from "./ClashResults.tsx";
import type { FilterTab } from "./FilterBar.tsx";
import type { IssueColumnId } from "./IssueTable.tsx";
import type { Issue } from "./issues.ts";
import type { IssueVariants } from "./issueVariants.ts";
import type { FieldValueOptions } from "./layouts.tsx";
import type { CollectionFilters, Conditions } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

/** Issues have one fixed scope, so there is no scope picker. */
export function useIssueFilters(conditions?: Conditions) {
	return useCollectionFilters({
		records: issues,
		fields: issueFields,
		matchesSearch: matchesIssue,
		isInScope: isInIssueScope,
		initialScope: issueScope,
		initialConditions: conditions,
	});
}

const noVariants: IssueVariants = {};

/** Assigned to has a tab of its own: it searches over a thousand accounts. */
const filterTabs: FilterTab[] = [
	{
		label: "Filter by",
		title: "Filter table by",
		fieldIds: ["status", "opened", "highPriority"],
	},
	{
		label: "Assigned to",
		title: "Filter table by assigned",
		fieldIds: ["assignee"],
	},
];

export interface IssueResultsProps extends Partial<FieldValueOptions> {
	filters: CollectionFilters<Issue>;
	/** The table when left out. */
	layout?: Layout;
	/** Leave out to show one layout with no switch. */
	onLayoutChange?: (layout: Layout) => void;
	switchLabels?: "icons" | "both";
	switchPlacement?: "bar" | "title";
	/** Whether search and Filter sit at the end of the title's line. */
	toolsAtEnd?: boolean;
	/** Whether search starts the line, with the title, count and Filter at its end. */
	searchAtStart?: boolean;
	/** Hidden columns keep their filters and chips. */
	hiddenColumns?: IssueColumnId[];
	/** Whether ⌘F or Ctrl+F goes to this search. At most one on a page. */
	shortcut?: boolean;
	headingLevel?: 2 | 4;
	/** For moving focus here, after something else has changed the results. */
	titleRef?: React.RefObject<HTMLHeadingElement | null>;
	/** The B choices of the Choices page. Without it, every choice is A. */
	variants?: IssueVariants;
}

/** The bar, the chips, the count and the results, for issues. */
export function IssueResults(props: IssueResultsProps) {
	const {
		filters,
		layout = "table",
		onLayoutChange,
		switchLabels = "icons",
		switchPlacement = "bar",
		toolsAtEnd = false,
		searchAtStart = false,
		fieldNames = true,
		markFiltered = false,
		hiddenColumns,
		shortcut = false,
		headingLevel = 2,
		titleRef: titleRefProp,
		variants = noVariants,
	} = props;

	const titleId = React.useId();
	const ownTitleRef = React.useRef<HTMLHeadingElement>(null);
	const titleRef = titleRefProp ?? ownTitleRef;
	const filterButtonRef = React.useRef<HTMLButtonElement>(null);

	const { matches, total } = filters;
	const countText = `${matches.length} of ${total} issues`;
	type Field = (typeof filters.fields)[number];
	const control = (opts: { field: Field; scope: CollectionFilters<Issue> }) => (
		<IssueFieldControl
			field={opts.field}
			filters={opts.scope}
			variants={variants}
		/>
	);
	// With Apply, the controls change a draft that each popover owns.
	const renderField = (field: Field) =>
		variants.apply ? (
			<ApplyScope filters={filters} noun="issues" fieldIds={[field.id]}>
				{(draft) => control({ field, scope: draft })}
			</ApplyScope>
		) : (
			control({ field, scope: filters })
		);
	const renderFields = variants.apply
		? (
				fields: Field[],
				layout: (render: (field: Field) => React.ReactNode) => React.ReactNode,
			) => (
				<ApplyScope
					filters={filters}
					noun="issues"
					fieldIds={fields.map(({ id }) => id)}
				>
					{(draft) => layout((field) => control({ field, scope: draft }))}
				</ApplyScope>
			)
		: undefined;

	const layoutSwitch = onLayoutChange && (
		<LayoutSwitch
			labels={switchLabels}
			value={layout}
			onChange={onLayoutChange}
		/>
	);

	return (
		<div className={styles.results}>
			<div
				className={
					searchAtStart ? `${styles.bar} ${styles.barSearchStart}` : styles.bar
				}
			>
				<div className={styles.titleLine}>
					<Typography
						ref={titleRef}
						id={titleId}
						tabIndex={-1}
						variant="subtitle-md"
						render={headingLevel === 2 ? <h2 /> : <h4 />}
						// The count says "issues", so with search at the start the title is only for screen readers.
						className={`${appStyles.heading} ${styles.title} ${searchAtStart ? appStyles.visuallyHidden : ""}`}
					>
						Issues
					</Typography>
					<div className={styles.countLine}>
						<Typography role="status">{countText}</Typography>
					</div>
					{switchPlacement === "title" && (
						<div className={styles.end}>{layoutSwitch}</div>
					)}
				</div>
				<div
					className={
						toolsAtEnd || (switchPlacement === "bar" && layoutSwitch)
							? `${styles.tools} ${styles.toolsEnd}`
							: styles.tools
					}
				>
					<SearchField
						label="Search ID or title"
						value={filters.search}
						onChange={filters.setSearch}
						shortcut={shortcut}
					/>
					<FilterButton
						ref={filterButtonRef}
						noun="issues"
						filters={filters}
						countText={countText}
						renderField={renderField}
						renderFields={renderFields}
						tabs={filterTabs}
					/>
					{switchPlacement === "bar" && layoutSwitch}
				</div>
			</div>

			<FilterChips
				filters={filters}
				countText={countText}
				filterButtonRef={filterButtonRef}
				renderField={renderField}
				chipPerValue={variants.chipPerValue}
			/>

			{/* Stays when nothing matches: the headers are a way back. */}
			{layout === "table" &&
				!(variants.emptyReplacesTable && matches.length === 0) && (
					<IssueTable
						filters={filters}
						labelledBy={titleId}
						countText={countText}
						hiddenColumns={hiddenColumns}
						columnFilters={variants.columnFilters}
						renderField={renderField}
						maxRows={
							(variants.tableHeight ?? "fixed") === "fixed"
								? fixedTableRows
								: undefined
						}
						headerSticksToWindow={variants.tableHeight === "page"}
					/>
				)}
			{layout === "cards" && matches.length > 0 && (
				<IssueCards
					filters={filters}
					labelledBy={titleId}
					headingLevel={headingLevel === 2 ? 3 : 5}
					fieldNames={fieldNames}
					markFiltered={markFiltered}
				/>
			)}
			{layout === "list" && matches.length > 0 && (
				<IssueList
					filters={filters}
					labelledBy={titleId}
					fieldNames={fieldNames}
					markFiltered={markFiltered}
				/>
			)}

			{matches.length === 0 && (
				<NoMatches filters={filters} filterButtonRef={filterButtonRef} />
			)}
		</div>
	);
}

interface NoMatchesProps {
	filters: CollectionFilters<Issue>;
	filterButtonRef: React.RefObject<HTMLButtonElement | null>;
}

/** Names what to clear, because clearing only the filters may not be enough. */
function NoMatches(props: NoMatchesProps) {
	const { filters, filterButtonRef } = props;
	const hasConditions = Object.keys(filters.conditions).length > 0;
	const hasSearch = filters.search.trim() !== "";
	const [cause, action] =
		hasConditions && hasSearch
			? ["this search and these filters", "Clear search and filters"]
			: hasSearch
				? ["this search", "Clear search"]
				: ["these filters", "Clear filters"];
	return (
		<div className={styles.empty}>
			<Typography variant="subtitle-lg" render={<p />}>
				No issues match {cause}.
			</Typography>
			<Button
				onClick={() => {
					filters.clearSearchAndConditions();
					filterButtonRef.current?.focus();
				}}
			>
				{action}
			</Button>
		</div>
	);
}
