/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// A small app with one table, whose place, search and filters are one state. The
// filter bar edits it directly, and the search dialog edits it in one go.
import * as React from "react";
import { flushSync } from "react-dom";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import Divider from "@mui/material/Divider";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgSearch } from "@stratakit/icons/search";
import { Icon } from "@stratakit/mui";
import { ClashResults } from "../filters/ClashResults.tsx";
import { clashFields, matchesClash } from "../filters/clashes.ts";
import {
	describeValues,
	useCollectionFilters,
} from "../filters/useCollectionFilters.ts";
import {
	describeShortcut,
	isPageCovered,
	isShortcut,
} from "../filters/useFindShortcut.ts";
import {
	addRecent,
	findPlaceFor,
	initialRecent,
	isInPlace,
	places,
	projectClashes,
	projectName,
} from "./project.ts";
import { getAllRows, Key } from "./rows.tsx";
import { SearchBox } from "./SearchBox.tsx";
import { SearchPanel, useIsPhone } from "./SearchPanel.tsx";

import type { Layout } from "../filters/ClashResults.tsx";
import type { Clash } from "../filters/clashes.ts";
import type {
	CollectionFilters,
	Conditions,
} from "../filters/useCollectionFilters.ts";
import type { Item, ProjectDocument } from "./project.ts";
import type { SearchPanelOptions, TableRequest } from "./SearchPanel.tsx";

import appStyles from "../App.module.css";
import filterStyles from "../filters/filters.module.css";
import styles from "./search.module.css";

const searchShortcut = describeShortcut("K");

/**
 * The optional props exist so the playground can compare options. Their defaults
 * are the suggested ones.
 */
interface SearchAppProps {
	/** What the header's search box does. */
	surface?: "dialog" | "list";
	/** What "Show in table" does to the filters that are already on the table. */
	showInTable?: "replace" | "add";
	/** What the dialog opens with. */
	panel?: SearchPanelOptions;
	/** Filters that start on the table. */
	initialConditions?: Conditions;
	/** Whether ⌘K or Ctrl+K opens this search. At most one on a page. */
	shortcut?: boolean;
	headingLevel?: 2 | 4;
	/** Whether to show controls for what the app can't do by itself. */
	demoControls?: boolean;
}

export function SearchApp(props: SearchAppProps) {
	const {
		surface = "dialog",
		showInTable = "replace",
		panel,
		initialConditions,
		shortcut = false,
		headingLevel = 2,
		demoControls = false,
	} = props;

	const filters = useCollectionFilters({
		records: projectClashes,
		fields: clashFields,
		matchesSearch: matchesClash,
		isInScope: isInPlace,
		initialScope: "North span",
		initialConditions,
	});
	const [source, setSource] = React.useState<string>();
	const [layout, setLayout] = React.useState<Layout>("table");
	const [recent, setRecent] = React.useState(initialRecent);
	const [details, setDetails] = React.useState<DetailsItem | null>(null);
	const [isOpen, setIsOpen] = React.useState(false);
	// Makes every draft a new one, even if the last dialog is still fading out.
	const [draftId, setDraftId] = React.useState(0);

	const isPhone = useIsPhone();
	const resultsRef = React.useRef<HTMLHeadingElement>(null);
	const detailsRef = React.useRef<HTMLHeadingElement>(null);
	const searchRef = React.useRef<HTMLButtonElement & HTMLInputElement>(null);
	/** Where focus goes once the dialog is gone, when it shouldn't go back. */
	const nextFocusRef = React.useRef<typeof resultsRef>(null);

	const dialogRef = React.useRef<HTMLDivElement>(null);

	const openDialog = () => {
		nextFocusRef.current = null;
		setDraftId((id) => id + 1);
		setIsOpen(true);
	};

	React.useEffect(() => {
		if (!shortcut) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			if (!isShortcut(event, "K")) return;
			if (!dialogRef.current && isPageCovered()) return;
			// Also when the dialog is open, because some browsers would take the key and
			// move to their address bar.
			event.preventDefault();
			if (!isOpen) openDialog();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	});

	const open = (item: Item): typeof resultsRef => {
		if (item.kind === "view") {
			// A view without words of its own shows everything that its filters match.
			filters.setSearch("");
			filters.setConditions(item.view.conditions);
			return resultsRef;
		}
		setRecent((old) => addRecent(old, item));
		if (item.kind === "place") {
			filters.setScope(item.place.path);
			setSource(undefined);
			return resultsRef;
		}
		setDetails(item);
		return detailsRef;
	};

	const show = (request: TableRequest) => {
		if (showInTable === "add") {
			if (request.search) filters.setSearch(request.search);
			filters.setConditions({ ...filters.conditions, ...request.conditions });
		} else {
			filters.setScope(findPlaceFor(request.matches, filters.scope));
			filters.setSearch(request.search);
			filters.setConditions(request.conditions);
		}
		setSource("From search");
		return resultsRef;
	};

	const closeAndFocus = (target: typeof resultsRef) => {
		nextFocusRef.current = target;
		setIsOpen(false);
	};

	const demoId = React.useId();
	const placeId = React.useId();

	return (
		<>
			{demoControls && (
				// Not a fieldset, because a legend can't sit in a row with the controls.
				<div
					role="group"
					aria-labelledby={demoId}
					className={filterStyles.demo}
				>
					<Typography id={demoId}>
						<strong>Demo controls</strong> (not part of the design)
					</Typography>
					<FormControl>
						<InputLabel id={placeId}>Model view</InputLabel>
						<Select
							labelId={placeId}
							value={filters.scope}
							onChange={(event) => {
								filters.setScope(String(event.target.value));
								setSource(undefined);
							}}
						>
							{places.map(({ path }) => (
								<MenuItem key={path} value={path}>
									{path}
								</MenuItem>
							))}
						</Select>
					</FormControl>
				</div>
			)}

			<div data-search-shell className={`${filterStyles.shell} ${styles.app}`}>
				<div className={`${filterStyles.shellHeader} ${styles.appHeader}`}>
					<div className={styles.appName}>
						<Typography className={appStyles.heading}>Clash review</Typography>
						<Divider
							orientation="vertical"
							role="presentation"
							className={filterStyles.shellDivider}
						/>
						<Typography color="textSecondary">{projectName}</Typography>
					</div>
					{surface === "dialog" ? (
						<Button
							ref={searchRef}
							variant="outlined"
							aria-haspopup="dialog"
							aria-keyshortcuts={shortcut ? searchShortcut.aria : undefined}
							startIcon={<Icon href={svgSearch} />}
							onClick={openDialog}
							className={styles.searchButton}
						>
							<span className={styles.searchButtonText}>
								Search this project…
							</span>
							{shortcut && (
								<span aria-hidden className={filterStyles.shortcut}>
									<Key>{searchShortcut.label}</Key>
								</span>
							)}
						</Button>
					) : (
						<SearchList
							inputRef={searchRef}
							recent={recent}
							onOpen={(item) => {
								let target = resultsRef;
								flushSync(() => {
									target = open(item);
								});
								target.current?.focus();
							}}
						/>
					)}
				</div>

				<div
					className={`${styles.appBody} ${demoControls ? filterStyles.shellBody : styles.exampleBody}`}
				>
					<div className={styles.appResults}>
						<ClashResults
							filters={filters}
							layout={layout}
							onLayoutChange={setLayout}
							headingLevel={headingLevel}
							source={source}
							titleRef={resultsRef}
							shortcut={shortcut}
						/>
					</div>
					{details && (
						<Details
							item={details}
							filters={filters}
							titleRef={detailsRef}
							headingLevel={headingLevel}
							onClose={() => {
								setDetails(null);
								searchRef.current?.focus();
							}}
						/>
					)}
				</div>
			</div>

			<Dialog
				ref={dialogRef}
				open={isOpen}
				onClose={() => setIsOpen(false)}
				fullScreen={isPhone}
				maxWidth={false}
				slotProps={{
					container: { className: styles.dialogContainer },
					paper: {
						"aria-label": `Search ${projectName}`,
						className: isPhone ? styles.dialogFull : styles.dialogPaper,
					},
					transition: {
						// Closing puts focus back where it was. This comes after that.
						onExited: () => {
							nextFocusRef.current?.current?.focus();
							nextFocusRef.current = null;
						},
					},
				}}
			>
				<SearchPanel
					key={draftId}
					{...panel}
					recent={recent}
					onOpen={(item) => closeAndFocus(open(item))}
					onShowInTable={(request) => closeAndFocus(show(request))}
					onClose={() => setIsOpen(false)}
					autoFocus
				/>
			</Dialog>
		</>
	);
}

// ----------------------------------------------------------------------------

interface SearchListProps {
	recent: Item[];
	onOpen: (item: Item) => void;
	inputRef: React.Ref<HTMLInputElement>;
}

/** The simpler option: one list under the header's box, with no tabs or filters. */
function SearchList(props: SearchListProps) {
	const { recent, onOpen, inputRef } = props;
	const [text, setText] = React.useState("");
	const words = text.trim();
	return (
		<SearchBox
			text={text}
			onTextChange={setText}
			rows={getAllRows({
				words,
				recent,
				onOpen: (item) => {
					setText("");
					onOpen(item);
				},
			})}
			emptyMessage={`Nothing in this project matches “${words}”.`}
			highlightFirst
			inputRef={inputRef}
		/>
	);
}

// ----------------------------------------------------------------------------

type DetailsItem = Extract<Item, { kind: "clash" | "document" }>;

interface DetailsProps {
	item: DetailsItem;
	filters: CollectionFilters<Clash>;
	titleRef: React.Ref<HTMLHeadingElement>;
	headingLevel: 2 | 4;
	onClose: () => void;
}

/** Opening a clash or a document never changes the table. */
function Details(props: DetailsProps) {
	const { item, filters, titleRef, headingLevel, onClose } = props;
	const titleId = React.useId();
	const { title, facts, note } =
		item.kind === "clash"
			? describeClash(item.clash, filters)
			: describeDocument(item.document);
	return (
		<section aria-labelledby={titleId} className={styles.details}>
			<div className={styles.detailsTitle}>
				<Typography
					ref={titleRef}
					id={titleId}
					tabIndex={-1}
					variant="subtitle-lg"
					render={headingLevel === 2 ? <h2 /> : <h4 />}
					className={`${appStyles.heading} ${filterStyles.title}`}
				>
					{title}
				</Typography>
				<IconButton label="Close details" onClick={onClose}>
					<Icon href={svgDismiss} />
				</IconButton>
			</div>
			<dl className={styles.facts}>
				{facts.map(([name, value]) => (
					<React.Fragment key={name}>
						<dt>{name}</dt>
						<dd>{value}</dd>
					</React.Fragment>
				))}
			</dl>
			{note && <Typography className={styles.detailsNote}>{note}</Typography>}
		</section>
	);
}

interface DetailsContent {
	title: string;
	facts: [name: string, value: string][];
	note?: string;
}

const describeClash = (
	clash: Clash,
	filters: CollectionFilters<Clash>,
): DetailsContent => ({
	title: clash.id,
	facts: [
		["Elements", clash.elements],
		["Status", clash.status],
		["Type", clash.type],
		["Place", clash.span],
	],
	note: explainMissing(clash, filters),
});

const describeDocument = (document: ProjectDocument): DetailsContent => ({
	title: document.name,
	facts: [
		["File type", document.fileType],
		["Folder", document.folder],
	],
	note: "This prototype has no page for a document.",
});

/** Why a clash isn't in the table. Without this, people would look for its row. */
function explainMissing(clash: Clash, filters: CollectionFilters<Clash>) {
	const { matches, scope, fields, conditions, search } = filters;
	if (matches.includes(clash)) return undefined;
	if (!isInPlace(clash, scope)) {
		return `Not in the table, because the table shows ${scope}.`;
	}
	const hiding = fields.find(
		({ id, getValue }) =>
			conditions[id] && !conditions[id].includes(getValue(clash)),
	);
	return hiding
		? `Not in the table, because the filter ${hiding.label}: ${describeValues(hiding, conditions[hiding.id])} hides it.`
		: `Not in the table, because it doesn't match the search “${search.trim()}”.`;
}
