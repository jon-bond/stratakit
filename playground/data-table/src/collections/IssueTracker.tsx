/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import useMediaQuery from "@mui/material/useMediaQuery";
import { svgAdd } from "@stratakit/icons/add";
import { svgBookmark } from "@stratakit/icons/bookmark";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgChevronRight } from "@stratakit/icons/chevron-right";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgFilter } from "@stratakit/icons/filter";
import { svgFolder } from "@stratakit/icons/folder";
import { svgSavedViews } from "@stratakit/icons/saved-views";
import { svgSearch } from "@stratakit/icons/search";
import { svgVisibilityShow } from "@stratakit/icons/visibility-show";
import { Icon } from "@stratakit/mui";
import { playgroundHref } from "../App.tsx";
import { describeTableCount } from "../contextual/ContextResults.tsx";
import { ProjectView } from "../contextual/ProjectView.tsx";
import { findInProject, isIssueInPlace } from "../contextual/project.ts";
import { focusFirstRow, SettledStatus } from "../contextual/shared.tsx";
import { LayoutSwitch } from "../filters/ClashResults.tsx";
import { IssueCards, IssueList } from "../filters/IssueItems.tsx";
import { issueFields, issues, matchesIssue } from "../filters/issues.ts";
import {
	describeValues,
	useCollectionFilters,
} from "../filters/useCollectionFilters.ts";
import { findShortcut, useFindShortcut } from "../filters/useFindShortcut.ts";
import { places } from "../search/project.ts";
import { FilterPanel } from "./FilterPanel.tsx";
import { Grid } from "./Grid.tsx";
import { column, initialView, orderIssues } from "./model.ts";
import { SavedViews, SortControl } from "./ViewControls.tsx";

import type { Layout } from "../filters/ClashResults.tsx";
import type { View } from "./model.ts";

import styles from "./tracker.module.css";

const project = "Riverside project";
const rootPlace = places[0].path;
const collection = {
	records: issues,
	fields: issueFields,
	matchesSearch: matchesIssue,
	isInScope: isIssueInPlace,
	initialScope: rootPlace,
};

/** Full-window Riverside workspace, independent of the playground navigation. */
export function IssueTracker() {
	const filters = useCollectionFilters({
		...collection,
		initialConditions: initialView.conditions,
	});
	const {
		search,
		conditions,
		scope,
		total,
		setSearch,
		setConditions,
		setScope,
	} = filters;
	const [layout, setLayout] = React.useState<Layout>("table");
	const [order, setOrder] = React.useState(initialView.order);
	const [hidden, setHidden] = React.useState(initialView.hidden);
	const matches = orderIssues(filters.matches, order);
	const sorted = { ...filters, matches };
	const maximum = Math.max(0, ...matches.map((issue) => issue.usersAffected));
	const count = Object.keys(conditions).length;
	const [views, setViews] = React.useState<{
		anchor: HTMLElement;
		create: boolean;
	} | null>(null);
	const [accountSearch, setAccountSearch] = React.useState("jane");
	const narrow = useMediaQuery("(max-width: 59.99rem)");
	const [pinned, setPinned] = React.useState(true);
	const [open, setOpen] = React.useState(!narrow);
	const [field, setField] = React.useState("");
	const toggleRef = React.useRef<HTMLButtonElement>(null);
	const headingRef = React.useRef<HTMLHeadingElement>(null);
	const inputRef = React.useRef<HTMLInputElement>(null);
	const [inProject, setInProject] = React.useState(false);
	const [words, setWords] = React.useState("");
	const [preview, setPreview] = React.useState<string | null>(null);
	const listRef = React.useRef<HTMLDivElement>(null);
	const found = React.useMemo(() => findInProject(words.trim()), [words]);
	const draft = useCollectionFilters({
		...collection,
		records: found.issues,
		isInScope: () => true,
		initialScope: project,
	});
	const text = inProject ? words : search;
	const setText = inProject ? setWords : setSearch;
	useFindShortcut(inputRef, true);

	React.useEffect(() => {
		document.title = "Issues – Riverside project";
		window.scrollTo(0, 0);
	}, []);
	React.useEffect(() => {
		setOpen(!narrow);
	}, [narrow]);

	const restore = (view: View) => {
		setInProject(false);
		setSearch(view.search);
		setConditions(view.conditions);
		setOrder(view.order);
		setHidden(view.hidden);
		setField("");
	};
	const edit = (id: string) => {
		setOpen(true);
		setField(id);
		requestAnimationFrame(() => {
			const facet =
				document.getElementById(`facet-${id}`) ??
				document.getElementById("panel-heading");
			facet?.focus();
			facet?.scrollIntoView({ block: "nearest" });
		});
	};
	const close = () => {
		setOpen(false);
		setField("");
		toggleRef.current?.focus();
	};
	const panel = (
		<FilterPanel
			filters={filters}
			field={field}
			onField={edit}
			pinned={pinned}
			onPin={() => setPinned(!pinned)}
			onClose={close}
			accountSearch={accountSearch}
			onAccountSearch={setAccountSearch}
		/>
	);
	const status =
		conditions.status?.length === 1
			? `${conditions.status[0].toLowerCase()} `
			: "";
	const summary = `${matches.length} ${status}${matches.length === 1 ? "issue" : "issues"}`;
	const resultProps = {
		filters: sorted,
		labelledBy: "issues",
		fieldNames: true,
		markFiltered: false,
	};

	return (
		<main
			className={styles.workspace}
			onKeyDown={(event) => {
				if (event.key !== "Escape" || event.defaultPrevented) return;
				if (inProject) {
					if (preview) setPreview(null);
					else setInProject(false);
					inputRef.current?.focus();
				} else if (open && !views) close();
			}}
		>
			<header className={styles.header}>
				<div className={styles.breadcrumb}>
					<a
						href={playgroundHref}
						title="All prototypes"
						aria-label="All prototypes"
					>
						<Icon href={svgFolder} />
					</a>
					<strong>{project}</strong>
					<Icon href={svgChevronRight} />
					<span className={styles.muted}>Issue tracker</span>
				</div>
				<div className={styles.search}>
					<div className={styles.target}>
						<select
							aria-label="Search target"
							value={inProject ? "Project" : "Issues"}
							onChange={(event) => {
								setInProject(event.target.value === "Project");
								inputRef.current?.focus();
							}}
						>
							<option>Issues</option>
							<option>Project</option>
						</select>
						<Icon href={svgChevronDown} />
					</div>
					<Icon href={svgSearch} />
					<input
						ref={inputRef}
						aria-label={inProject ? "Search project" : "Search issues"}
						aria-keyshortcuts={findShortcut.aria}
						placeholder={
							inProject
								? "Search places, issues and documents"
								: "Search by ID or title"
						}
						value={text}
						onChange={(event) => {
							setText(event.target.value);
							setPreview(null);
						}}
						onKeyDown={(event) => {
							if (
								inProject &&
								(event.key === "Enter" || event.key === "ArrowDown")
							)
								focusFirstRow(listRef.current);
						}}
					/>
					{text ? (
						<IconButton
							label="Clear search"
							size="small"
							onClick={() => {
								setText("");
								inputRef.current?.focus();
							}}
						>
							<Icon href={svgDismiss} />
						</IconButton>
					) : (
						<kbd>{findShortcut.label}</kbd>
					)}
				</div>
				<div className={styles.user}>
					<Button
						variant="text"
						startIcon={<Icon href={svgSavedViews} />}
						onClick={(event) =>
							setViews({ anchor: event.currentTarget, create: false })
						}
					>
						Saved views
					</Button>
					<span className={styles.divider} />
					<Avatar className={styles.avatar}>JB</Avatar>
				</div>
			</header>
			<SavedViews
				anchor={views?.anchor ?? null}
				create={!!views?.create}
				current={{ search, conditions, order, hidden }}
				restore={restore}
				onClose={() => setViews(null)}
			/>
			{inProject ? (
				<div className={styles.project}>
					<ProjectView
						words={words.trim()}
						found={found}
						draft={draft}
						current={{ scope, conditions, search }}
						tableCount={describeTableCount(filters)}
						previewKey={preview}
						onPreview={setPreview}
						onClosePreview={() => {
							setPreview(null);
							inputRef.current?.focus();
						}}
						onBack={() => {
							setInProject(false);
							inputRef.current?.focus();
						}}
						onLeaveStart={() => inputRef.current?.focus()}
						listRef={listRef}
						onApply={(next) => {
							setScope(next.scope);
							setSearch(next.search);
							setConditions(next.conditions);
							setInProject(false);
							requestAnimationFrame(() => headingRef.current?.focus());
						}}
					/>
				</div>
			) : (
				<div className={styles.body}>
					<section
						className={styles.results}
						aria-labelledby="issues"
						onClick={(event) => {
							if (
								!pinned &&
								open &&
								!(event.target as Element).closest(
									"button, [role=button], [role=menuitem]",
								)
							)
								setOpen(false);
						}}
					>
						<div className={styles.toolbar}>
							<h1 id="issues" tabIndex={-1} ref={headingRef}>
								Issues
							</h1>
							<span className={styles.badge}>
								{matches.length} of {total}
							</span>
							<SettledStatus>{describeTableCount(filters)}</SettledStatus>
							<div className={styles.spacer} />
							{layout === "table" && hidden.length > 0 && (
								<Button
									variant="text"
									startIcon={<Icon href={svgVisibilityShow} />}
									onClick={() => setHidden([])}
								>
									{hidden.length === 1
										? `Show ${column(hidden[0]).label}`
										: "Show all columns"}
								</Button>
							)}
							<Button
								ref={toggleRef}
								variant="outlined"
								aria-expanded={open}
								className={styles.filters}
								startIcon={<Icon href={svgFilter} />}
								onClick={() => (open ? close() : edit(""))}
							>
								Filters{count > 0 ? ` ${count}` : ""}
							</Button>
							<SortControl order={order} onOrder={setOrder} />
							<span className={styles.divider} />
							<LayoutSwitch
								labels="icons"
								value={layout}
								onChange={setLayout}
							/>
						</div>
						<div className={styles.toolbar}>
							{scope !== rootPlace && (
								<Chip
									variant="outlined"
									label={scope}
									deleteLabel="All places"
									onDelete={() => setScope(rootPlace)}
								/>
							)}
							{filters.fields.map(
								(item) =>
									conditions[item.id] && (
										<Chip
											key={item.id}
											variant="outlined"
											label={
												item.label +
												": " +
												describeValues(item, conditions[item.id])
											}
											deleteLabel="Remove"
											onClick={() => edit(item.id)}
											onDelete={() => filters.setValues(item.id, [])}
										/>
									),
							)}
							<Button
								variant="text"
								startIcon={<Icon href={svgAdd} />}
								onClick={() => edit("add")}
							>
								Add filter
							</Button>
							{count > 0 && (
								<>
									<span className={styles.divider} />
									<Button variant="text" onClick={filters.clearConditions}>
										Clear filters
									</Button>
								</>
							)}
							<div className={styles.spacer} />
							<Button
								color="primary"
								variant="text"
								startIcon={<Icon href={svgBookmark} />}
								onClick={(event) =>
									setViews({ anchor: event.currentTarget, create: true })
								}
							>
								Save as view
							</Button>
						</div>
						{layout === "table" && (
							<Grid
								filters={sorted}
								maximum={maximum}
								order={order}
								onOrder={setOrder}
								hidden={hidden}
								onHide={(id) => setHidden([...hidden, id])}
								onFilter={edit}
							/>
						)}
						{layout === "cards" && (
							<IssueCards {...resultProps} headingLevel={2} />
						)}
						{layout === "list" && <IssueList {...resultProps} />}
						{matches.length ? (
							<footer className={styles.totals}>
								{summary}
								<span className={styles.spacer} />
								<span className={styles.muted}>Highest impact</span>
								<strong>
									{maximum} {maximum === 1 ? "user" : "users"}
								</strong>
							</footer>
						) : (
							<div className={styles.row}>
								No matching issues
								{search && (
									<Button onClick={() => setSearch("")}>
										Clear issue search
									</Button>
								)}
							</div>
						)}
					</section>
					{narrow ? (
						<Drawer anchor="right" open={open} onClose={close}>
							{panel}
						</Drawer>
					) : (
						open && panel
					)}
				</div>
			)}
		</main>
	);
}
