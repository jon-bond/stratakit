/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// What the project has for the words, in place of the table. Looking changes
// nothing: the table moves only when a button here says what it will do.
import * as React from "react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Typography from "@mui/material/Typography";
import { svgArrowLeft } from "@stratakit/icons/arrow-left";
import { svgArrowRight } from "@stratakit/icons/arrow-right";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgTable } from "@stratakit/icons/table";
import { Icon } from "@stratakit/mui";
import {
	FilterButton,
	FilterChips,
	QuickFilter,
} from "../filters/FilterBar.tsx";
import { describeValues, getChosen } from "../filters/useCollectionFilters.ts";
import { getItemKey, projectName } from "../search/project.ts";
import { countOf, getItemRow, Key } from "../search/rows.tsx";
import { contextFilterTabs, renderContextField } from "./ContextResults.tsx";
import {
	countInPlace,
	getAssignee,
	getMatches,
	planTransfer,
	revealClash,
} from "./model.ts";
import { handleRowKeys, SettledStatus, TargetIcon } from "./shared.tsx";

import type { Clash } from "../filters/clashes.ts";
import type { CollectionFilters } from "../filters/useCollectionFilters.ts";
import type { findInProject, Item } from "../search/project.ts";
import type { CollectionState, HiddenBy } from "./model.ts";

import appStyles from "../App.module.css";
import filterStyles from "../filters/filters.module.css";
import searchStyles from "../search/search.module.css";
import styles from "./contextual.module.css";

type PreviewItem = Exclude<Item, { kind: "view" }>;

interface ProjectViewProps {
	/** Trimmed query for this target. */
	words: string;
	/** Project matches before applying draft conditions. */
	found: ReturnType<typeof findInProject>;
	/** Ticks on the clashes found. They are a draft until they are shown in the table. */
	draft: CollectionFilters<Clash>;
	/** Applied place, search and conditions used for comparison. */
	current: CollectionState;
	/** The table's own count, such as "3 of 8 clashes in North span". */
	tableCount: string;
	/** Stable identity of the result being inspected. */
	previewKey: string | null;
	/** Selects a result or clears a stale preview. */
	onPreview: (key: string | null) => void;
	/** Closes the preview and restores focus within this search. */
	onClosePreview: () => void;
	/** Leaves project search and focuses the collection. */
	onBack: () => void;
	/** Changes the table once, and goes back to it. */
	onApply: (next: CollectionState) => void;
	/** Up from the first result goes back to the field. */
	onLeaveStart: () => void;
	/** List used for keyboard navigation and focus restoration. */
	listRef: React.Ref<HTMLDivElement>;
}

/** Previews project matches before applying any changes to the collection. */
export function ProjectView(props: ProjectViewProps) {
	const {
		words,
		found,
		draft,
		current,
		tableCount,
		previewKey,
		onPreview,
		onClosePreview,
		onBack,
		onApply,
		onLeaveStart,
		listRef,
	} = props;
	const titleId = React.useId();
	const previewId = React.useId();
	const draftButtonRef = React.useRef<HTMLButtonElement>(null);
	const previewRef = React.useRef<HTMLElement>(null);

	const groups: { label: string; items: PreviewItem[] }[] = words
		? [
				{
					label: "Places",
					items: found.places.map((place) => ({ kind: "place", place })),
				},
				{
					label: "Clashes",
					items: draft.matches.map((clash) => ({ kind: "clash", clash })),
				},
				{
					label: "Documents",
					items: found.documents.map((document) => ({
						kind: "document",
						document,
					})),
				},
			]
		: [];
	const items = groups.flatMap((group) => group.items);
	const previewed = items.find((item) => getItemKey(item) === previewKey);
	const hasDraft = Object.keys(draft.conditions).length > 0;
	const transfer = planTransfer({
		words,
		draft: draft.conditions,
		current,
	});

	const countText = !words
		? `Searches all of ${projectName}`
		: `${items.length ? countOf(items.length, "result", "results") : "No results"} in ${projectName}`;
	const draftCount = `${draft.matches.length} of ${found.clashes.length} clashes found`;
	const renderField = renderContextField(draft);

	// On a narrow screen the preview is below the list, and may be out of sight.
	React.useEffect(() => {
		if (previewKey) previewRef.current?.scrollIntoView({ block: "nearest" });
	}, [previewKey]);

	// A filter can hide the clash that is previewed. Without this, the first
	// Escape would close a preview that isn't there.
	const isStale = previewKey !== null && !previewed;
	React.useEffect(() => {
		if (isStale) onPreview(null);
	}, [isStale, onPreview]);

	return (
		<section
			data-project-results
			aria-labelledby={titleId}
			className={styles.project}
		>
			<div className={styles.projectBar}>
				<div className={filterStyles.titleLine}>
					<Typography
						id={titleId}
						variant="subtitle-md"
						render={<h2 />}
						className={`${appStyles.heading} ${styles.iconTitle}`}
					>
						<TargetIcon target="project" />
						Project results
					</Typography>
					<Typography data-count="project">{countText}</Typography>
					<SettledStatus>{countText}</SettledStatus>
				</div>
				<div className={styles.currentTable}>
					<Icon href={svgTable} />
					<Typography color="textSecondary" data-table-summary>
						Your table is unchanged: {tableCount}
						{current.search.trim() && `, search “${current.search.trim()}”`}
					</Typography>
					<Button
						variant="text"
						startIcon={<Icon href={svgArrowLeft} />}
						onClick={onBack}
					>
						Back to table
					</Button>
				</div>
			</div>

			<div className={styles.projectBody}>
				{/* The keys are only a faster way to move between the buttons inside. */}
				<div
					ref={listRef}
					className={styles.projectList}
					onKeyDown={(event) => handleRowKeys(event, onLeaveStart)}
				>
					{!words && (
						<div className={filterStyles.empty}>
							<Typography variant="subtitle-lg" render={<p />}>
								Search places, clashes and documents.
							</Typography>
							<Typography color="textSecondary">
								Nothing you find here changes your table until you choose to
								show it there.
							</Typography>
						</div>
					)}

					{groups.map(({ label, items: groupItems }) => {
						const isClashes = label === "Clashes";
						// Stays while a filter hides every clash, to hold the way to clear it.
						if (!groupItems.length && !(isClashes && found.clashes.length)) {
							return null;
						}
						const groupId = `${titleId}-${label}`;
						return (
							<div key={label} className={styles.group}>
								<div className={styles.groupHeader}>
									<Typography
										id={groupId}
										variant="body-sm"
										render={<h3 />}
										className={styles.groupLabel}
									>
										{label} ({groupItems.length})
									</Typography>
									{isClashes && (
										<div className={styles.draftTools}>
											<QuickFilter
												control="switch"
												label="Open only"
												filters={draft}
												fieldId="status"
												value="Open"
											/>
											<FilterButton
												ref={draftButtonRef}
												noun="the clashes found"
												filters={draft}
												countText={draftCount}
												renderField={renderField}
												tabs={contextFilterTabs}
											/>
										</div>
									)}
								</div>
								{isClashes && (
									<FilterChips
										filters={draft}
										countText={draftCount}
										filterButtonRef={draftButtonRef}
										renderField={renderField}
									/>
								)}
								{isClashes && !groupItems.length && (
									<Typography color="textSecondary">
										{countOf(
											found.clashes.length,
											"clash matches",
											"clashes match",
										)}{" "}
										“{words}”, but these filters hide{" "}
										{found.clashes.length === 1 ? "it" : "them"}.
									</Typography>
								)}
								<List aria-labelledby={groupId} className={styles.rows}>
									{groupItems.map((item) => {
										const key = getItemKey(item);
										const row = getItemRow(item, { onOpen: () => {} });
										const isPreviewed = key === previewKey;
										return (
											<ListItem key={key} disablePadding>
												<ListItemButton
													data-row
													data-key={key}
													selected={isPreviewed}
													aria-expanded={isPreviewed}
													aria-controls={isPreviewed ? previewId : undefined}
													onClick={() => onPreview(isPreviewed ? null : key)}
													className={styles.row}
												>
													{row.icon && <Icon href={row.icon} />}
													<span className={searchStyles.rowName}>
														{row.name}
													</span>
													<span className={searchStyles.rowWhere}>
														<span className={appStyles.visuallyHidden}>, </span>
														{row.where}
													</span>
													<span className={searchStyles.rowDetail}>
														<span className={appStyles.visuallyHidden}>, </span>
														{row.detail}
													</span>
												</ListItemButton>
											</ListItem>
										);
									})}
								</List>
							</div>
						);
					})}

					{words && items.length === 0 && !found.clashes.length && (
						<div className={filterStyles.empty}>
							<Typography variant="subtitle-lg" render={<p />}>
								Nothing in this project matches “{words}”.
							</Typography>
							<Typography color="textSecondary">
								Check the spelling, or try a clash ID such as C-102.
							</Typography>
						</div>
					)}
				</div>

				{previewed && (
					<Preview
						ref={previewRef}
						id={previewId}
						item={previewed}
						current={current}
						onApply={onApply}
						onClose={onClosePreview}
					/>
				)}
			</div>

			{words && transfer.matches.length > 0 && (
				<TransferSummary
					transfer={transfer}
					hasDraft={hasDraft}
					onApply={() => onApply(transfer.next)}
				/>
			)}

			{/* The field and the rows already work this way for screen readers. */}
			<div aria-hidden className={styles.hints}>
				{items.length > 0 && (
					<>
						<Hint keys="↑ ↓" label="Move" />
						<Hint keys="↵" label="Preview" />
					</>
				)}
				<Hint
					keys="Esc"
					label={previewed ? "Close preview" : "Back to table"}
				/>
			</div>
		</section>
	);
}

/** Shows a keyboard shortcut beside the action it performs. */
function Hint(props: { keys: string; label: string }) {
	const { keys, label } = props;
	return (
		<Typography
			variant="body-sm"
			color="textSecondary"
			render={<span />}
			className={searchStyles.keyHint}
		>
			<Key>{keys}</Key> {label}
		</Typography>
	);
}

// ----------------------------------------------------------------------------

interface TransferSummaryProps {
	/** Proposed changes and the exact records that would be shown. */
	transfer: ReturnType<typeof planTransfer>;
	/** Whether the project filters constrain the transfer. */
	hasDraft: boolean;
	/** Commits the previewed changes and returns to the collection. */
	onApply: () => void;
}

/** Everything "Show in table" will do, before it is pressed. */
function TransferSummary(props: TransferSummaryProps) {
	const { transfer, hasDraft, onApply } = props;
	const { matches, lines, next } = transfer;
	const titleId = React.useId();
	const total = countInPlace(next.scope, next).total;
	return (
		<section aria-labelledby={titleId} className={styles.transfer}>
			<div>
				<Typography
					id={titleId}
					variant="subtitle-md"
					render={<h3 />}
					className={appStyles.heading}
				>
					Show {countOf(matches.length, "clash", "clashes")} in the table
				</Typography>
				<Typography color="textSecondary">
					{matches.map(({ id }) => id).join(", ")}. The table would show{" "}
					{matches.length} of {total} clashes in {next.scope}
					{hasDraft ? "" : ", with no filters"}. Sort and layout stay.
				</Typography>
			</div>
			<dl className={styles.changes}>
				{lines.map(({ label, from, to, changed }) => (
					<div key={label} data-changed={changed}>
						<dt>{label}</dt>
						{changed ? (
							<dd>
								<span className={appStyles.visuallyHidden}>from </span>
								<span className={styles.from}>{from}</span>
								<Icon href={svgArrowRight} className={styles.arrow} />
								<span className={appStyles.visuallyHidden}> to </span>
								<strong className={appStyles.heading}>{to}</strong>
							</dd>
						) : (
							<dd>
								{to} <span className={styles.from}>(no change)</span>
							</dd>
						)}
					</div>
				))}
			</dl>
			<div className={filterStyles.actions}>
				<Button onClick={onApply}>Show {matches.length} in table</Button>
			</div>
		</section>
	);
}

// ----------------------------------------------------------------------------

interface PreviewProps {
	/** Preview element scrolled into view on narrow screens. */
	ref: React.Ref<HTMLElement>;
	/** Identifier referenced by the expanded result. */
	id: string;
	/** Project result being inspected. */
	item: PreviewItem;
	/** Applied place, search and conditions used for comparison. */
	current: CollectionState;
	/** Commits the previewed changes and returns to the collection. */
	onApply: (next: CollectionState) => void;
	/** Dismisses the inspector and returns to its result. */
	onClose: () => void;
}

interface PreviewContent {
	kind: string;
	title: string;
	facts: [name: string, value: string][];
	/** Why it is or isn't in the table. */
	noteTitle?: string;
	note: string;
	action?: { label: string; next: CollectionState; changes?: string[] };
}

/** Explains how opening one result would affect the current collection. */
function Preview(props: PreviewProps) {
	const { ref, id, item, current, onApply, onClose } = props;
	const titleId = React.useId();
	const content = describeItem(item, current);
	const { action } = content;
	return (
		<section
			ref={ref}
			id={id}
			aria-labelledby={titleId}
			className={`${searchStyles.details} ${styles.preview}`}
		>
			<div className={searchStyles.detailsTitle}>
				<div>
					<Typography variant="body-sm" color="textSecondary">
						{content.kind} preview
					</Typography>
					<Typography
						id={titleId}
						variant="subtitle-lg"
						render={<h3 />}
						className={appStyles.heading}
					>
						{content.title}
					</Typography>
				</div>
				<IconButton label="Close preview" onClick={onClose}>
					<Icon href={svgDismiss} />
				</IconButton>
			</div>
			<dl className={searchStyles.facts}>
				{content.facts.map(([name, value]) => (
					<React.Fragment key={name}>
						<dt>{name}</dt>
						<dd>{value}</dd>
					</React.Fragment>
				))}
			</dl>
			{/* Read out when a row is previewed, as focus stays on the row. */}
			<div role="status" className={styles.previewNote}>
				{content.noteTitle && (
					<Typography render={<strong />} className={appStyles.heading}>
						{content.noteTitle}
					</Typography>
				)}
				<Typography>{content.note}</Typography>
				{action?.changes && (
					<div>
						<strong>Showing this clash will make these changes</strong>
						<ul>
							{action.changes.map((change) => (
								<li key={change}>{change}</li>
							))}
						</ul>
					</div>
				)}
			</div>
			{action && (
				<div className={filterStyles.actions}>
					<Button onClick={() => onApply(action.next)}>{action.label}</Button>
				</div>
			)}
		</section>
	);
}

function describeItem(item: PreviewItem, current: CollectionState) {
	switch (item.kind) {
		case "clash":
			return describeClash(item.clash, current);
		case "place":
			return describePlace(item.place.path, item.place, current);
		case "document":
			return {
				kind: "Document",
				title: item.document.name,
				facts: [
					["File type", item.document.fileType],
					["Folder", item.document.folder],
				],
				note: "This prototype has no page for a document. Your table is as it was.",
			} satisfies PreviewContent;
	}
}

function describeClash(clash: Clash, current: CollectionState): PreviewContent {
	const shared = {
		kind: "Clash",
		title: `${clash.id} · ${clash.elements}`,
		facts: [
			["Place", clash.span],
			["Status", clash.status],
			["Type", clash.type],
			["Assigned to", getAssignee(clash)],
		] satisfies PreviewContent["facts"],
	};
	const untouched = "Looking at it here doesn't change your table.";
	// Every cause, so the button always leads to a table that has the clash.
	const { causes, next } = revealClash(clash, current);
	if (!causes.length) {
		return { ...shared, note: "This clash is in your table." };
	}
	const results = countOf(getMatches(next).length, "result", "results");
	const describe = (hiddenBy: HiddenBy) => {
		switch (hiddenBy.cause) {
			case "place":
				return {
					title: `Not in ${current.scope}`,
					why: `Your table shows ${current.scope}.`,
					action: `Go to ${clash.span}`,
					change: `Change place from ${current.scope} to ${clash.span}`,
				};
			case "search":
				return {
					title: `Hidden by your search “${current.search.trim()}”`,
					why: `Your search “${current.search.trim()}” doesn't match it.`,
					action: "Clear search",
					change: `Clear search “${current.search.trim()}”`,
				};
			case "filter": {
				const { field } = hiddenBy;
				const chosen = getChosen(current.conditions, field.id);
				return {
					title: `Hidden by ${field.label}: ${describeValues(field, chosen)}`,
					why: `This clash has ${field.label}: ${field.getValue(clash)}.`,
					action: `Remove ${field.label}`,
					change: `Remove ${field.label}: ${describeValues(field, chosen)}`,
				};
			}
		}
	};
	const reasons = causes.map(describe);
	const [first, ...others] = reasons;
	if (!others.length) {
		return {
			...shared,
			noteTitle: first.title,
			note: `${first.why} ${untouched}`,
			action: { label: `${first.action} · ${results}`, next },
		};
	}
	return {
		...shared,
		noteTitle: `Hidden by ${causes.length} things`,
		note: `${reasons.map(({ why }) => why).join(" ")} ${untouched}`,
		action: {
			label: `Show it in the table · ${results}`,
			changes: reasons.map(({ change }) => change),
			next,
		},
	};
}

function describePlace(
	path: string,
	place: { name: string; where: string },
	current: CollectionState,
): PreviewContent {
	const { matching, total } = countInPlace(path, current);
	const isCurrent = path === current.scope;
	return {
		kind: "Place",
		title: place.name,
		facts: [
			["In", place.where || projectName],
			["Clashes", String(total)],
			["With your search and filters", `${matching} of ${total}`],
		],
		note: isCurrent
			? "Your table already shows this place."
			: "Going there changes only the place. Your search, filters and sort stay.",
		action: isCurrent
			? undefined
			: {
					label: `Go to ${path} · ${countOf(matching, "result", "results")}`,
					next: { ...current, scope: path },
				},
	};
}
