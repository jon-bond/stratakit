/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// A small app with one search field. Where you last worked decides what the
// field searches, and each target keeps its own words.
import * as React from "react";
import { flushSync } from "react-dom";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import { svgChevronRight } from "@stratakit/icons/chevron-right";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgUndo } from "@stratakit/icons/undo";
import { Icon } from "@stratakit/mui";
import { issueFields, matchesIssue } from "../filters/issues.ts";
import { useCollectionFilters } from "../filters/useCollectionFilters.ts";
import { isPageCovered, isShortcut } from "../filters/useFindShortcut.ts";
import { projectName } from "../search/project.ts";
import { useIsPhone } from "../search/SearchPanel.tsx";
import { ContextResults, describeTableCount } from "./ContextResults.tsx";
import {
	compareStates,
	countInProject,
	describeChanges,
	initialSearchState,
	searchReducer,
} from "./model.ts";
import { PlaceTree } from "./PlaceTree.tsx";
import { ProjectView } from "./ProjectView.tsx";
import { findInProject, isIssueInPlace, projectIssues } from "./project.ts";
import { focusFirstRow, TargetIcon } from "./shared.tsx";
import { TargetField } from "./TargetField.tsx";

import type { Layout } from "../filters/ClashResults.tsx";
import type { IssueColumnId } from "../filters/IssueTable.tsx";
import type { Conditions } from "../filters/useCollectionFilters.ts";
import type { CollectionState, LocalTarget, SortId, Target } from "./model.ts";

import appStyles from "../App.module.css";
import filterStyles from "../filters/filters.module.css";
import styles from "./contextual.module.css";
import "./forced-colors.css";

const everywhere = () => true;
const openOnly: Conditions = { status: ["Open"] };

/** A change to the table that came from the project, and what it replaced. */
interface Applied {
	before: CollectionState;
	after: CollectionState;
	changes: string;
}

interface ContextualSearchProps {
	/** Whether ⌘F, ⌘K and their Ctrl forms come here. At most one on a page. */
	shortcuts?: boolean;
	/**
	 * The product's icon for what its collection holds, shown in the picker and
	 * on the results' title. A table, if it has none.
	 */
	collectionIcon?: string;
}

/** Coordinates the shared search field, local results and project draft. */
export function ContextualSearch(props: ContextualSearchProps) {
	const { shortcuts = false, collectionIcon } = props;

	const filters = useCollectionFilters({
		records: projectIssues,
		fields: issueFields,
		matchesSearch: matchesIssue,
		isInScope: isIssueInPlace,
		initialScope: "North span",
		initialConditions: openOnly,
	});
	const [state, dispatch] = React.useReducer(searchReducer, initialSearchState);
	const { target, texts } = state;
	const [sort, setSort] = React.useState<SortId>("id");
	const [layout, setLayout] = React.useState<Layout>("table");
	const [hiddenColumns, setHiddenColumns] = React.useState<IssueColumnId[]>([]);
	const [applied, setApplied] = React.useState<Applied | null>(null);

	// The project's issues and the ticks on them. Kept here, so the draft is
	// still there after a look at the table.
	const projectWords = texts.project.trim();
	const found = React.useMemo(
		() => findInProject(projectWords),
		[projectWords],
	);
	const draft = useCollectionFilters({
		records: found.issues,
		fields: issueFields,
		matchesSearch: matchesIssue,
		isInScope: everywhere,
		initialScope: projectName,
	});

	const isPhone = useIsPhone();
	const inputRef = React.useRef<HTMLInputElement>(null);
	const titleRef = React.useRef<HTMLHeadingElement>(null);
	const treeToggleRef = React.useRef<HTMLButtonElement>(null);
	const [treeOpen, setTreeOpen] = React.useState(false);
	const treeRef = React.useRef<HTMLUListElement>(null);
	const projectListRef = React.useRef<HTMLDivElement>(null);
	/** Where focus was when the project opened, for Escape to go back to. */
	const returnRef = React.useRef<{
		element: HTMLElement;
		section: string | undefined;
	} | null>(null);

	const current: CollectionState = {
		scope: filters.scope,
		search: filters.search,
		conditions: filters.conditions,
	};

	// The words for issues are the table's search itself, never a copy of it.
	const text = target === "issues" ? filters.search : texts[target];
	const setText = (next: string) => {
		if (target === "places" && next.trim()) setTreeOpen(true);
		if (target === "issues") filters.setSearch(next);
		else dispatch({ type: "text", target, text: next });
	};
	const words = text.trim();

	const focusField = () => {
		inputRef.current?.focus();
		inputRef.current?.select();
	};

	/** A click or focus in a section makes it the target. Nothing else changes. */
	const sectionProps = (section: LocalTarget) => ({
		"data-section": section,
		"data-active": target === section,
		onFocusCapture: () => dispatch({ type: "target", target: section }),
		onClickCapture: () => dispatch({ type: "target", target: section }),
	});

	const openProject = () => {
		if (target !== "project") {
			const element = document.activeElement;
			returnRef.current =
				element instanceof HTMLElement && element !== inputRef.current
					? {
							element,
							section:
								element.closest<HTMLElement>("[data-section]")?.dataset.section,
						}
					: null;
			// Select the restored project query after React updates the shared input.
			flushSync(() => dispatch({ type: "target", target: "project" }));
		}
		focusField();
	};

	/** The only way words reach the project without being typed there. */
	const carry = (carried: string) => {
		returnRef.current = null;
		flushSync(() => dispatch({ type: "carry", words: carried }));
		focusField();
	};

	const focusSection = (section: string | undefined) => {
		if (section === "issues") titleRef.current?.focus();
		else if (section === "places") {
			(
				treeRef.current?.querySelector<HTMLElement>("[aria-current]") ??
				treeRef.current?.querySelector<HTMLElement>("[data-row]") ??
				treeToggleRef.current ??
				inputRef.current
			)?.focus();
		}
	};

	/** Leaves the project. The table is as it was, and so are the project's words. */
	const goBack = (to?: "table") => {
		const from = returnRef.current;
		returnRef.current = null;
		flushSync(() => dispatch({ type: "back" }));
		if (to === "table") focusSection("issues");
		// The sections were away while the project was shown, so they are new.
		else if (from?.element.isConnected) from.element.focus();
		else if (from?.section) focusSection(from.section);
		else inputRef.current?.focus();
	};

	/** Changes the table once, with a way to undo it, and goes to the table. */
	const apply = (next: CollectionState) => {
		const before = current;
		flushSync(() => {
			filters.setScope(next.scope);
			filters.setSearch(next.search);
			filters.setConditions(next.conditions);
			setApplied({
				before,
				after: next,
				changes: describeChanges(compareStates(before, next)),
			});
			dispatch({ type: "target", target: "issues" });
		});
		returnRef.current = null;
		titleRef.current?.focus();
	};

	const undo = () => {
		if (!applied) return;
		const { before } = applied;
		flushSync(() => {
			filters.setScope(before.scope);
			filters.setSearch(before.search);
			filters.setConditions(before.conditions);
			setApplied(null);
		});
		titleRef.current?.focus();
	};

	// Gone as soon as the table is changed again, when undoing would lose that.
	const isApplied =
		applied !== null &&
		applied.after.scope === current.scope &&
		applied.after.search === current.search &&
		applied.after.conditions === current.conditions;

	React.useEffect(() => {
		if (!shortcuts) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			const isFind = isShortcut(event, "F");
			if (!isFind && !isShortcut(event, "K")) return;
			// A dialog, a menu or another text box keeps its own keys.
			if (isPageCovered() || isOtherEditable(event.target, inputRef.current)) {
				return;
			}
			if (!isFind) {
				// Even when the project is open: a browser would go to its address bar.
				event.preventDefault();
				openProject();
				return;
			}
			const inField = document.activeElement === inputRef.current;
			// Pressed again from the field, it is the browser's own Find.
			if (inField && target !== "project") return;
			event.preventDefault();
			if (target === "project") {
				returnRef.current = null;
				flushSync(() => dispatch({ type: "back" }));
			}
			focusField();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	});

	const closePreview = () => {
		if (!state.previewKey) return;
		const key = state.previewKey;
		const wasInField = document.activeElement === inputRef.current;
		flushSync(() => dispatch({ type: "preview", key: null }));
		if (!wasInField) {
			projectListRef.current
				?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
				?.focus();
		}
	};

	const handleKeyDown = (event: React.KeyboardEvent) => {
		// A menu or popover that is open takes Escape itself, and stops it here.
		if (event.key !== "Escape" || target !== "project") return;
		if (state.previewKey) {
			closePreview();
			return;
		}
		goBack();
	};

	const targetText: Record<Target, string> = {
		issues: `Search covers issues in ${filters.scope}`,
		places: "Search covers places",
		project: `Search covers ${projectName}`,
	};
	const tableCount = describeTableCount(filters);

	return (
		// Escape leaves the project from anywhere inside.
		<div
			data-contextual-search
			className={`${filterStyles.shell} ${styles.app}`}
			onKeyDown={handleKeyDown}
		>
			<div className={`${filterStyles.shellHeader} ${styles.header}`}>
				<div className={styles.names}>
					{/* The project's name is the way to its search, as a section's is. */}
					<Button
						variant="text"
						aria-label={`Search ${projectName}`}
						aria-pressed={target === "project"}
						startIcon={<TargetIcon target="project" />}
						onClick={openProject}
						className={styles.projectName}
					>
						{projectName}
					</Button>
					<Icon href={svgChevronRight} />
					<Typography color="textSecondary">Issue review</Typography>
				</div>
				<TargetField
					target={target}
					text={text}
					scope={filters.scope}
					onTextChange={setText}
					onTargetChange={(next) => {
						if (next === "project") returnRef.current = null;
						dispatch({ type: "target", target: next });
					}}
					onCarry={
						target !== "project" && words ? () => carry(words) : undefined
					}
					onEnterResults={
						target === "places"
							? () => {
									if (isPhone && !treeOpen) flushSync(() => setTreeOpen(true));
									focusFirstRow(treeRef.current);
								}
							: target === "project"
								? () => focusFirstRow(projectListRef.current)
								: undefined
					}
					inputRef={inputRef}
					sheet={isPhone}
					collectionIcon={collectionIcon}
				/>
				{/* The picker shows the target. This says it when a section sets it. */}
				<p role="status" className={appStyles.visuallyHidden}>
					{targetText[target]}
				</p>
			</div>

			{target === "project" ? (
				<div className={styles.body}>
					<ProjectView
						words={projectWords}
						found={found}
						draft={draft}
						current={current}
						tableCount={tableCount}
						previewKey={state.previewKey}
						onPreview={(key) => dispatch({ type: "preview", key })}
						onClosePreview={closePreview}
						onBack={() => goBack("table")}
						onApply={apply}
						onLeaveStart={focusField}
						listRef={projectListRef}
					/>
				</div>
			) : (
				<div className={`${styles.body} ${styles.sections}`}>
					<div {...sectionProps("places")} className={styles.section}>
						<PlaceTree
							words={texts.places.trim()}
							current={current}
							onPick={filters.setScope}
							projectCount={countInProject(
								texts.places.trim(),
								draft.conditions,
							)}
							onCarry={() => carry(texts.places.trim())}
							onLeaveStart={focusField}
							collapsible={isPhone}
							expanded={treeOpen}
							onExpandedChange={setTreeOpen}
							toggleRef={treeToggleRef}
							listRef={treeRef}
						/>
					</div>
					<div {...sectionProps("issues")} className={styles.section}>
						<ContextResults
							collectionIcon={collectionIcon}
							filters={filters}
							sort={sort}
							onSortChange={setSort}
							layout={layout}
							onLayoutChange={setLayout}
							hiddenColumns={hiddenColumns}
							onHiddenColumnsChange={setHiddenColumns}
							titleRef={titleRef}
							onEditSearch={() => {
								flushSync(() => dispatch({ type: "target", target: "issues" }));
								focusField();
							}}
							projectCount={countInProject(
								filters.search.trim(),
								draft.conditions,
							)}
							onCarry={() => carry(filters.search.trim())}
							notice={
								isApplied && (
									<Alert
										severity="success"
										role="status"
										action={
											<>
												<Button
													startIcon={<Icon href={svgUndo} />}
													onClick={undo}
												>
													Undo
												</Button>
												<IconButton
													label="Dismiss"
													onClick={() => {
														setApplied(null);
														titleRef.current?.focus();
													}}
												>
													<Icon href={svgDismiss} />
												</IconButton>
											</>
										}
									>
										<strong className={appStyles.heading}>
											Showing {tableCount}.
										</strong>{" "}
										{applied.changes} Your sort, columns and layout stayed the
										same.
									</Alert>
								)
							}
						/>
					</div>
				</div>
			)}
		</div>
	);
}

/** Whether the key was pressed in a text box that isn't the search field. */
function isOtherEditable(target: EventTarget | null, field: Element | null) {
	if (!(target instanceof HTMLElement) || target === field) return false;
	return (
		target.isContentEditable ||
		target instanceof HTMLTextAreaElement ||
		(target instanceof HTMLInputElement &&
			!["checkbox", "radio", "button", "submit", "reset"].includes(target.type))
	);
}
