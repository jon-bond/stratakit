/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The clashes in the current place. Built from the filter bar's own parts, so
// the quick filter, column filters, chips, counts and layouts share one state.
import * as React from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormLabel from "@mui/material/FormLabel";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { LayoutSwitch } from "../filters/ClashResults.tsx";
import {
	FilterButton,
	FilterChips,
	QuickFilter,
} from "../filters/FilterBar.tsx";
import { ClashCards, ClashList, FieldHeader } from "../filters/layouts.tsx";
import { describeValues, getChosen } from "../filters/useCollectionFilters.ts";
import { countOf } from "../search/rows.tsx";
import {
	assigneeFieldId,
	explainNoMatches,
	getAssignee,
	sortClashes,
	sorts,
} from "./model.ts";
import { SettledStatus, TargetIcon } from "./shared.tsx";

import type { Layout } from "../filters/ClashResults.tsx";
import type { Clash } from "../filters/clashes.ts";
import type { FilterTab } from "../filters/FilterBar.tsx";
import type {
	CollectionFilters,
	FilterField,
} from "../filters/useCollectionFilters.ts";
import type { CollectionState, SortId } from "./model.ts";

import appStyles from "../App.module.css";
import filterStyles from "../filters/filters.module.css";
import styles from "./contextual.module.css";

/** The count that every part of the page uses for the table. */
export const describeTableCount = (filters: CollectionFilters<Clash>) =>
	filters.total
		? `${filters.matches.length} of ${filters.total} clashes in ${filters.scope}`
		: `0 clashes in ${filters.scope}`;

/** Assigned to has a search of its own. Every other field is a checklist. */
/** As on the Filter bar page: the list of people has a tab of its own. */
export const contextFilterTabs: FilterTab[] = [
	{
		label: "Filter by",
		title: "Filter clashes by",
		fieldIds: ["status", "type"],
	},
	{
		label: "Assigned to",
		title: "Filter clashes by assigned",
		fieldIds: ["assignee"],
	},
];

export const renderContextField =
	(filters: CollectionFilters<Clash>) => (field: FilterField<Clash>) =>
		field.id === assigneeFieldId ? (
			<AssigneeChecklist field={field} filters={filters} />
		) : undefined;

interface ContextResultsProps {
	/** The product's icon for its collection. A table, if it has none. */
	collectionIcon?: string;
	/** Collection whose matching records and conditions are displayed. */
	filters: CollectionFilters<Clash>;
	/** Field that orders all matching clashes. */
	sort: SortId;
	/** Sets the ordering without changing which records match. */
	onSortChange: (sort: SortId) => void;
	/** Presentation of the current matches. */
	layout: Layout;
	/** Switches presentation while keeping collection state. */
	onLayoutChange: (layout: Layout) => void;
	/** Heading focused after applying or undoing changes. */
	titleRef: React.RefObject<HTMLHeadingElement | null>;
	/** Shown above the clashes after something else changed them. */
	notice?: React.ReactNode;
	/** Makes clashes the target, with focus in the field. */
	onEditSearch: () => void;
	/** How many results the project has for the table's search. */
	projectCount: number;
	/** Copies the local query into project search on explicit request. */
	onCarry: () => void;
}

/** Displays the active search, editable conditions and sorted clashes. */
export function ContextResults(props: ContextResultsProps) {
	const {
		filters,
		sort,
		onSortChange,
		layout,
		onLayoutChange,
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
	const sorted = { ...filters, matches: sortClashes(filters.matches, sort) };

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
						<TargetIcon target="clashes" collectionIcon={collectionIcon} />
						Clash results
					</Typography>
					<Typography data-count="clashes" className={filterStyles.countLine}>
						{countText}
					</Typography>
					<SettledStatus>{countText}</SettledStatus>
					{/* Stays in sight while the field shows another target's words. */}
					{words && (
						<Chip
							variant="outlined"
							label={`Search: “${words}”`}
							deleteLabel="Clear search"
							onClick={onEditSearch}
							onDelete={() => {
								filters.setSearch("");
								titleRef.current?.focus();
							}}
						/>
					)}
				</div>
				<div className={`${filterStyles.tools} ${filterStyles.toolsEnd}`}>
					<QuickFilter
						control="switch"
						label="Open only"
						filters={filters}
						fieldId="status"
						value="Open"
					/>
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
						noun="clashes"
						filters={filters}
						countText={countText}
						renderField={renderField}
						tabs={contextFilterTabs}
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
			/>

			{notice}

			{layout === "table" && total > 0 && (
				<ContextTable
					filters={sorted}
					labelledBy={titleId}
					countText={countText}
				/>
			)}
			{layout === "cards" && matches.length > 0 && (
				<ClashCards
					filters={sorted}
					labelledBy={titleId}
					headingLevel={3}
					fieldNames
					markFiltered={false}
				/>
			)}
			{layout === "list" && matches.length > 0 && (
				<ClashList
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

interface ContextTableProps {
	/** Collection whose matching records and conditions are displayed. */
	filters: CollectionFilters<Clash>;
	/** Heading that names the results table. */
	labelledBy: string;
	/** Current match count for the filter controls. */
	countText: string;
}

const columns: { id: string; label: string }[] = [
	{ id: "id", label: "ID" },
	{ id: "elements", label: "Element pair" },
	{ id: "status", label: "Status" },
	{ id: "type", label: "Type" },
	{ id: assigneeFieldId, label: "Assigned to" },
];

/** Gets only the rows that match, in order, and knows nothing about filters. */
function ContextTable(props: ContextTableProps) {
	const { filters, labelledBy, countText } = props;
	const renderField = renderContextField(filters);
	return (
		<TableContainer>
			<Table aria-labelledby={labelledBy}>
				<TableHead>
					<TableRow>
						{columns.map((column) => {
							const field = filters.fields.find(({ id }) => id === column.id);
							return (
								<TableCell key={column.id} className={appStyles.headerCell}>
									{field ? (
										<FieldHeader
											field={field}
											filters={filters}
											countText={countText}
											renderField={renderField}
										/>
									) : (
										column.label
									)}
								</TableCell>
							);
						})}
					</TableRow>
				</TableHead>
				<TableBody>
					{filters.matches.map((clash) => (
						<TableRow key={clash.id}>
							<TableCell
								render={<th />}
								scope="row"
								className={filterStyles.idCell}
							>
								{clash.id}
							</TableCell>
							<TableCell>{clash.elements}</TableCell>
							<TableCell>{clash.status}</TableCell>
							<TableCell>{clash.type}</TableCell>
							<TableCell>{getAssignee(clash)}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</TableContainer>
	);
}

// ----------------------------------------------------------------------------

interface AssigneeChecklistProps {
	/** Field whose account options are searchable. */
	field: FilterField<Clash>;
	/** Collection whose matching records and conditions are displayed. */
	filters: CollectionFilters<Clash>;
}

/**
 * A filter with a search inside it. The search only narrows the names listed
 * here: it is not the table's search, and no clash comes or goes as you type.
 */
function AssigneeChecklist(props: AssigneeChecklistProps) {
	const { field, filters } = props;
	const [search, setSearch] = React.useState("");
	const chosen = getChosen(filters.conditions, field.id);
	const text = search.trim().toLowerCase();
	const shown = field.values.filter((name) =>
		name.toLowerCase().includes(text),
	);
	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<TextField
				type="search"
				label={<span className={appStyles.visuallyHidden}>Search names</span>}
				placeholder="Search names…"
				value={search}
				onChange={(event) => setSearch(event.target.value)}
				className={styles.nameSearch}
			/>
			<FormGroup>
				{shown.map((name) => (
					<FormControlLabel
						key={name}
						label={name}
						control={
							<Checkbox
								checked={chosen.includes(name)}
								onChange={() =>
									filters.toggleValue({ fieldId: field.id, value: name })
								}
							/>
						}
					/>
				))}
			</FormGroup>
			{shown.length === 0 && (
				<Typography color="textSecondary">No names match.</Typography>
			)}
		</FormControl>
	);
}

// ----------------------------------------------------------------------------

interface NoMatchesProps {
	/** Collection whose matching records and conditions are displayed. */
	filters: CollectionFilters<Clash>;
	/** Number of matches offered by project search. */
	projectCount: number;
	/** Copies the local query into project search on explicit request. */
	onCarry: () => void;
	/** The button that was pressed is about to go. */
	onChanged: () => void;
}

/**
 * Says what hides the clashes, and offers the smallest change that shows some.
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
				? `No clashes match “${words}” with ${field.label}: ${values}.`
				: `No clashes have ${field.label}: ${values} with your other filters.`;
			text = `${countOf(count, "clash matches", "clashes match")} in ${scope} without ${field.label}. Removing it keeps your place${words ? " and search" : ""}.`;
			action = {
				label: `Remove ${field.label} · ${results(count)}`,
				run: () => filters.setValues(field.id, []),
			};
			break;
		}
		case "filters":
			title = `No clashes${matching} with these filters.`;
			text = `${countOf(reason.count, "clash matches", "clashes match")} in ${scope} without them. Clearing filters keeps your place${words ? " and search" : ""}.`;
			action = {
				label: `Clear filters · ${results(reason.count)}`,
				run: filters.clearConditions,
			};
			break;
		case "search":
			title = `No clashes in ${scope} match “${words}”.`;
			text =
				"The search covers IDs and element names in this place, not the rest of the project.";
			action = {
				label: `Clear search · ${results(reason.count)}`,
				run: () => filters.setSearch(""),
			};
			break;
		case "both":
			title = `No clashes in ${scope} match “${words}”.`;
			text = `Your filters hide every clash in ${scope} too, so clearing the search alone would still show none. Clearing both keeps your place.`;
			action = {
				label: `Clear search and filters · ${results(reason.count)}`,
				run: () => {
					filters.setSearch("");
					filters.clearConditions();
				},
			};
			break;
		case "place":
			title = `There are no clashes in ${scope}.`;
			text = "Choose another place to see its clashes.";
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
