/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { svgGrid } from "@stratakit/icons/grid";
import { svgList } from "@stratakit/icons/list";
import { svgTable } from "@stratakit/icons/table";
import { Icon } from "@stratakit/mui";
import {
	FilterButton,
	FilterChips,
	QuickFilter,
	SearchField,
} from "./FilterBar.tsx";
import { ClashCards, ClashList, ClashTable } from "./layouts.tsx";

import type { Clash } from "./clashes.ts";
import type { FieldValueOptions } from "./layouts.tsx";
import type { CollectionFilters } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

export type Layout = "table" | "cards" | "list";

const layouts = [
	{ value: "table", label: "Table", icon: svgTable },
	{ value: "cards", label: "Cards", icon: svgGrid },
	{ value: "list", label: "List", icon: svgList },
] as const;

/**
 * The optional props exist so the playground can compare options. Their defaults
 * are the current choices.
 */
export interface ClashResultsProps extends Partial<FieldValueOptions> {
	filters: CollectionFilters<Clash>;
	layout: Layout;
	searchControl?: React.ReactNode;
	hideQuickFilter?: boolean;
	filterFeedback?: React.ReactNode;
	/** Leave out to show one layout with no switch. */
	onLayoutChange?: (layout: Layout) => void;
	switchLabels?: "icons" | "both";
	switchPlacement?: "bar" | "title";
	headingLevel?: 2 | 4;
	/** What chose these clashes, shown after the count. */
	source?: string;
	/** For moving focus here, after something else has changed the results. */
	titleRef?: React.RefObject<HTMLHeadingElement | null>;
	/** Whether ⌘F or Ctrl+F goes to this search. At most one on a page. */
	shortcut?: boolean;
	hideType?: boolean;
	/** Whether the last attempt to refresh the clashes failed. */
	failed?: boolean;
	onRetry?: () => void;
}

export function ClashResults(props: ClashResultsProps) {
	const {
		filters,
		layout,
		onLayoutChange,
		switchLabels = "icons",
		switchPlacement = "bar",
		fieldNames = true,
		markFiltered = false,
		headingLevel = 2,
		source = "From model",
		titleRef: titleRefProp,
		shortcut = false,
		hideType = false,
		failed = false,
		onRetry,
	} = props;

	const titleId = React.useId();
	const ownTitleRef = React.useRef<HTMLHeadingElement>(null);
	const titleRef = titleRefProp ?? ownTitleRef;
	const filterButtonRef = React.useRef<HTMLButtonElement>(null);

	const { matches, total, scope } = filters;
	const countText = total
		? `${matches.length} of ${total} clashes in ${scope}`
		: `0 clashes in ${scope}`;

	const layoutSwitch = onLayoutChange && (
		<LayoutSwitch
			labels={switchLabels}
			value={layout}
			onChange={onLayoutChange}
		/>
	);

	return (
		<div className={styles.results}>
			<div className={styles.bar}>
				<div className={styles.titleLine}>
					<Typography
						ref={titleRef}
						id={titleId}
						tabIndex={-1}
						variant="subtitle-md"
						render={headingLevel === 2 ? <h2 /> : <h4 />}
						className={`${appStyles.heading} ${styles.title}`}
					>
						Clash results
					</Typography>
					<div className={styles.countLine}>
						<Typography role="status">{countText}</Typography>
						<Typography color="textSecondary">· {source}</Typography>
					</div>
					{switchPlacement === "title" && (
						<div className={styles.end}>{layoutSwitch}</div>
					)}
				</div>
				<div
					className={
						switchPlacement === "bar"
							? `${styles.tools} ${styles.toolsEnd}`
							: styles.tools
					}
				>
					{props.searchControl ?? (
						<SearchField
							label="Search ID or element"
							value={filters.search}
							onChange={filters.setSearch}
							shortcut={shortcut}
						/>
					)}
					{!props.hideQuickFilter && (
						<QuickFilter
							label="Open only"
							filters={filters}
							fieldId="status"
							value="Open"
						/>
					)}
					<FilterButton
						ref={filterButtonRef}
						noun="clashes"
						filters={filters}
						countText={countText}
					/>
					{switchPlacement === "bar" && layoutSwitch}
				</div>
			</div>

			<FilterChips
				filters={filters}
				countText={countText}
				filterButtonRef={filterButtonRef}
			/>

			{props.filterFeedback}

			{failed && (
				<Alert
					severity="error"
					role="alert"
					action={
						<Button
							onClick={() => {
								onRetry?.();
								// The message and this button are about to go.
								titleRef.current?.focus();
							}}
						>
							Retry
						</Button>
					}
				>
					Couldn't refresh. These are the last results.
				</Alert>
			)}

			{/* Stays when nothing matches: a list opened from a header needs somewhere
			    to hang from, and the headers are a way back. */}
			{layout === "table" && total > 0 && (
				<ClashTable
					filters={filters}
					labelledBy={titleId}
					countText={countText}
					hideType={hideType}
				/>
			)}
			{layout === "cards" && matches.length > 0 && (
				<ClashCards
					filters={filters}
					labelledBy={titleId}
					headingLevel={headingLevel === 2 ? 3 : 5}
					fieldNames={fieldNames}
					markFiltered={markFiltered}
				/>
			)}
			{layout === "list" && matches.length > 0 && (
				<ClashList
					filters={filters}
					labelledBy={titleId}
					fieldNames={fieldNames}
					markFiltered={markFiltered}
				/>
			)}

			{total === 0 && (
				<div className={styles.empty}>
					<Typography variant="subtitle-lg" render={<p />}>
						There are no clashes in {scope}.
					</Typography>
					{/* No clear button, because clearing filters wouldn't help. */}
					<Typography color="textSecondary">
						{Object.keys(filters.conditions).length > 0 &&
							"Your filters are kept. "}
						Change the model view to see other clashes.
					</Typography>
				</div>
			)}
			{total > 0 && matches.length === 0 && (
				<NoMatches filters={filters} filterButtonRef={filterButtonRef} />
			)}
		</div>
	);
}

interface NoMatchesProps {
	filters: CollectionFilters<Clash>;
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
				No clashes match {cause} in {filters.scope}.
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

interface LayoutSwitchProps {
	labels: "icons" | "both";
	value: Layout;
	onChange: (layout: Layout) => void;
}

export function LayoutSwitch(props: LayoutSwitchProps) {
	const { labels, value, onChange } = props;
	return (
		<ToggleButtonGroup
			exclusive
			aria-label="Layout"
			value={value}
			onChange={(_, next: Layout | null) => {
				// One layout is always on, so pressing it again does nothing.
				if (next) onChange(next);
			}}
		>
			{layouts.map((layout) =>
				labels === "icons" ? (
					<ToggleButton
						key={layout.value}
						value={layout.value}
						label={layout.label}
					>
						<Icon href={layout.icon} />
					</ToggleButton>
				) : (
					<ToggleButton
						key={layout.value}
						value={layout.value}
						render={
							<Button
								variant="outlined"
								startIcon={<Icon href={layout.icon} />}
							/>
						}
					>
						{layout.label}
					</ToggleButton>
				),
			)}
		</ToggleButtonGroup>
	);
}
