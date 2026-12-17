/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Everything inside the search dialog. Its words and ticks are a draft, which goes
// away with the panel. Nothing outside changes until a callback is called.
import * as React from "react";
import { flushSync } from "react-dom";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgDocument } from "@stratakit/icons/document";
import { svgFlag } from "@stratakit/icons/flag";
import { svgFolder } from "@stratakit/icons/folder";
import { svgTag } from "@stratakit/icons/tag";
import { Icon } from "@stratakit/mui";
import { clashFields, matchesClash } from "../filters/clashes.ts";
import { FilterButton, FilterChips } from "../filters/FilterBar.tsx";
import { FieldChecklist } from "../filters/FilterPopover.tsx";
import {
	describeValues,
	useCollectionFilters,
} from "../filters/useCollectionFilters.ts";
import { documentFields, matchesName, projectName } from "./project.ts";
import {
	countOf,
	findInProject,
	getAllRows,
	getItemRow,
	Key,
} from "./rows.tsx";
import { SearchBox } from "./SearchBox.tsx";
import { completeSlash, parseSlash } from "./slash.ts";

import type { Clash } from "../filters/clashes.ts";
import type {
	CollectionFilters,
	Conditions,
} from "../filters/useCollectionFilters.ts";
import type { Item } from "./project.ts";
import type { Row } from "./rows.tsx";

import filterStyles from "../filters/filters.module.css";
import styles from "./search.module.css";

/** Only these kinds have filters. The others share no fields with them. */
type FilteredTab = "clashes" | "documents";
type TabValue = "all" | "places" | FilteredTab;

interface SlashField {
	id: string;
	tab: FilteredTab;
	label: string;
	values: string[];
	icon: string;
}

const fieldIcons: Record<string, string> = {
	status: svgFlag,
	type: svgTag,
	fileType: svgDocument,
	folder: svgFolder,
};

const slashFields: SlashField[] = [
	...clashFields.map((field) => ({ ...field, tab: "clashes" as const })),
	...documentFields.map((field) => ({ ...field, tab: "documents" as const })),
].map(({ id, tab, label, values }) => ({
	id,
	tab,
	label,
	values,
	icon: fieldIcons[id],
}));

/** A tab with filters lists only its own. */
const getSlashFields = (tab: TabValue) =>
	tab === "clashes" || tab === "documents"
		? slashFields.filter((field) => field.tab === tab)
		: slashFields;

const everywhere = () => true;

export const useIsPhone = () => useMediaQuery("(max-width: 599.95px)");

// ----------------------------------------------------------------------------

/** The draft, on its way to the table. */
export interface TableRequest {
	search: string;
	conditions: Conditions;
	matches: Clash[];
}

/**
 * Exists so the playground can compare options. The defaults are the suggested
 * ones.
 */
export interface SearchPanelOptions {
	/** On a phone, filters are always behind a button. */
	filterPlacement?: "column" | "button";
	highlightFirst?: boolean;
	/** What picking a filter with `/` leads to. Ticks need a filter column. */
	afterField?: "values" | "ticks";
	initialText?: string;
	initialTab?: TabValue;
	/** Ticks on the Clashes tab. */
	initialConditions?: Conditions;
}

interface SearchPanelProps extends SearchPanelOptions {
	recent: Item[];
	onOpen: (item: Item) => void;
	onShowInTable: (request: TableRequest) => void;
	/** Leave out when there is nothing to close. */
	onClose?: () => void;
	autoFocus?: boolean;
}

export function SearchPanel(props: SearchPanelProps) {
	const {
		filterPlacement = "column",
		highlightFirst = true,
		afterField = "values",
		initialText = "",
		initialTab = "all",
		initialConditions,
		recent,
		onOpen,
		onShowInTable,
		onClose,
		autoFocus,
	} = props;

	const isPhone = useIsPhone();
	const hasColumn = filterPlacement === "column" && !isPhone;
	const project = isPhone ? "this project" : projectName;

	const baseId = React.useId();
	const inputRef = React.useRef<HTMLInputElement>(null);
	const columnRef = React.useRef<HTMLDivElement>(null);
	const [listContainer, setListContainer] =
		React.useState<HTMLDivElement | null>(null);

	const [text, setText] = React.useState(initialText);
	const [tab, setTab] = React.useState(initialTab);
	// Set by picking a filter after a slash, and gone as soon as the text changes.
	const [pickedId, setPickedId] = React.useState<string | null>(null);

	const slash = parseSlash(text, getSlashFields(tab));
	const picked = slash?.fields.find(({ id }) => id === pickedId);
	const words = (slash ? slash.before : text).trim();

	// Searched here, so the filters below only have to count and tick.
	const found = React.useMemo(() => findInProject(words), [words]);
	const clashFilters = useCollectionFilters({
		records: found.clashes,
		fields: clashFields,
		matchesSearch: matchesClash,
		isInScope: everywhere,
		initialScope: projectName,
		initialConditions,
	});
	const documentFilters = useCollectionFilters({
		records: found.documents,
		fields: documentFields,
		matchesSearch: matchesName,
		isInScope: everywhere,
		initialScope: projectName,
	});

	const changeText = (next: string) => {
		setText(next);
		setPickedId(null);
	};
	const dropSlash = () => changeText(slash ? slash.before.trimEnd() : text);

	const changeTab = (next: TabValue) => {
		// A filter's name means nothing on a tab that doesn't have that filter.
		if (picked || (slash && !parseSlash(text, getSlashFields(next)))) {
			dropSlash();
		}
		setTab(next);
	};

	const pickField = (field: SlashField) => {
		if (!slash) return;
		if (afterField === "ticks" && hasColumn) {
			flushSync(() => {
				dropSlash();
				setTab(field.tab);
			});
			columnRef.current
				?.querySelector<HTMLElement>(`[data-field="${field.id}"] input`)
				?.focus();
			return;
		}
		setTab(field.tab);
		setText(completeSlash(slash, field.label));
		setPickedId(field.id);
	};

	const clearFilters = (filters: { clearConditions: () => void }) => {
		filters.clearConditions();
		// The button that was pressed is about to go.
		inputRef.current?.focus();
	};

	const clashCount = `${clashFilters.matches.length} of ${clashFilters.total} clashes in ${project}`;
	const documentCount = `${documentFilters.matches.length} of ${documentFilters.total} documents in ${project}`;
	const foundCount =
		found.places.length + found.clashes.length + found.documents.length;

	let rows: Row[];
	let countText: string;
	let emptyMessage: React.ReactNode = null;

	if (slash && picked) {
		const options = { fieldId: picked.id, onPicked: dropSlash };
		rows =
			picked.tab === "clashes"
				? getValueRows(clashFilters, {
						...options,
						records: found.clashes,
						nouns: ["clash", "clashes"],
					})
				: getValueRows(documentFilters, {
						...options,
						records: found.documents,
						nouns: ["document", "documents"],
					});
		countText = `${countOf(rows.length, "value", "values")} for ${picked.label}`;
	} else if (slash) {
		rows = slash.fields.map((field) => ({
			key: `filter:${field.id}`,
			icon: field.icon,
			name: field.label,
			isFilter: true,
			where: tabLabels[field.tab],
			detail: field.values.join(", "),
			typed: slash.name,
			onPick: () => pickField(field),
		}));
		countText = countOf(rows.length, "filter", "filters");
	} else if (tab === "all") {
		rows = getAllRows({ words, recent, onOpen });
		countText = words
			? `${foundCount ? countOf(foundCount, "result", "results") : "No results"} in ${project}`
			: `Searches all of ${project}`;
		emptyMessage = (
			<EmptyMessage title={`Nothing in this project matches “${words}”.`}>
				Check the spelling, or try a clash ID such as C-102.
			</EmptyMessage>
		);
	} else if (tab === "places") {
		rows = found.places.map((place) =>
			getItemRow({ kind: "place", place }, { typed: words, onOpen }),
		);
		countText = `${rows.length ? countOf(rows.length, "place", "places") : "No places"} in ${project}`;
		emptyMessage = (
			<NoneOfKind noun="places" words={words} elsewhere={foundCount} />
		);
	} else if (tab === "clashes") {
		rows = clashFilters.matches.map((clash) =>
			getItemRow(
				{ kind: "clash", clash },
				{ typed: words, withType: true, onOpen },
			),
		);
		countText = clashCount;
		emptyMessage = found.clashes.length ? (
			<HiddenByFilters
				title={`No ${describeClashes(clashFilters)} clashes`}
				words={words}
				hidden={countOf(found.clashes.length, "clash does", "clashes do")}
				onClear={() => clearFilters(clashFilters)}
			/>
		) : (
			<NoneOfKind noun="clashes" words={words} elsewhere={foundCount} />
		);
	} else {
		rows = documentFilters.matches.map((document) =>
			getItemRow({ kind: "document", document }, { typed: words, onOpen }),
		);
		countText = documentCount;
		emptyMessage = found.documents.length ? (
			<HiddenByFilters
				title="No documents with these filters"
				words={words}
				hidden={countOf(
					found.documents.length,
					"document does",
					"documents do",
				)}
				onClear={() => clearFilters(documentFilters)}
			/>
		) : (
			<NoneOfKind noun="documents" words={words} elsewhere={foundCount} />
		);
	}

	const canShowInTable =
		tab === "clashes" && !slash && clashFilters.matches.length > 0;
	const tabCounts: Record<TabValue, number> = {
		all: foundCount,
		places: found.places.length,
		clashes: found.clashes.length,
		documents: found.documents.length,
	};

	return (
		<div className={`${styles.panel} ${isPhone ? styles.phone : ""}`}>
			<div className={styles.panelHeader}>
				<div className={styles.boxLine}>
					<SearchBox
						text={text}
						onTextChange={changeText}
						rows={rows}
						emptyMessage={emptyMessage}
						highlightFirst={highlightFirst}
						listContainer={listContainer}
						slashHint={!isPhone}
						onEscape={onClose}
						inputRef={inputRef}
						autoFocus={autoFocus}
					/>
					{onClose &&
						(isPhone ? (
							<Button onClick={onClose}>Close</Button>
						) : (
							<IconButton label="Close" onClick={onClose}>
								<Icon href={svgDismiss} />
							</IconButton>
						))}
				</div>
				<Tabs
					aria-label="Kinds of result"
					size={isPhone ? "small" : "medium"}
					// The narrowest phones have no room for four tabs with counts.
					variant={isPhone ? "scrollable" : "standard"}
					scrollButtons={false}
					value={tab}
					onChange={(_, next: TabValue) => changeTab(next)}
				>
					{tabValues.map((value) => (
						<Tab
							key={value}
							id={`${baseId}-tab-${value}`}
							aria-controls={`${baseId}-panel`}
							value={value}
							label={
								// A count before you type would only say how big the project is.
								words
									? `${tabLabels[value]} (${tabCounts[value]})`
									: tabLabels[value]
							}
							// Keeps focus in the box when a mouse picks a tab.
							onMouseDown={(event) => event.preventDefault()}
						/>
					))}
				</Tabs>
			</div>

			<div
				role="tabpanel"
				id={`${baseId}-panel`}
				aria-labelledby={`${baseId}-tab-${tab}`}
				className={styles.panelBody}
			>
				{hasColumn && tab === "clashes" && (
					<FilterColumn
						ref={columnRef}
						filters={clashFilters}
						onClear={() => clearFilters(clashFilters)}
					/>
				)}
				{hasColumn && tab === "documents" && (
					<FilterColumn
						ref={columnRef}
						filters={documentFilters}
						onClear={() => clearFilters(documentFilters)}
					/>
				)}
				<div className={styles.panelResults}>
					{!hasColumn && tab === "clashes" && (
						<FilterLine
							noun="clashes"
							filters={clashFilters}
							countText={clashCount}
						/>
					)}
					{!hasColumn && tab === "documents" && (
						<FilterLine
							noun="documents"
							filters={documentFilters}
							countText={documentCount}
						/>
					)}
					<div ref={setListContainer} className={styles.list} />
				</div>
			</div>

			<div className={styles.panelFooter}>
				<Typography
					variant="body-sm"
					color="textSecondary"
					role="status"
					className={styles.panelCount}
				>
					{countText}
				</Typography>
				{!isPhone && (
					// The box's description and its list already say this to screen readers.
					<div aria-hidden className={styles.keys}>
						{tab === "all" && words && !slash && rows.length > 0 && (
							<KeyHint label="Filter" keys="/" />
						)}
						{rows.length > 0 && (
							<>
								<KeyHint label="Move" keys="↑ ↓" />
								<KeyHint label={slash ? "Choose" : "Open"} keys="↵" />
							</>
						)}
						{onClose && <KeyHint label="Close" keys="Esc" />}
					</div>
				)}
				{canShowInTable && (
					<Button
						onClick={() =>
							onShowInTable({
								search: words,
								conditions: clashFilters.conditions,
								matches: clashFilters.matches,
							})
						}
					>
						{isPhone
							? `Show ${countOf(rows.length, "clash", "clashes")}`
							: `Show ${rows.length} in table`}
					</Button>
				)}
			</div>
		</div>
	);
}

const tabLabels: Record<TabValue, string> = {
	all: "All",
	places: "Places",
	clashes: "Clashes",
	documents: "Documents",
};
const tabValues = Object.keys(tabLabels) as TabValue[];

// ----------------------------------------------------------------------------

interface ValueRowsOptions<T> {
	records: T[];
	fieldId: string;
	nouns: [one: string, many: string];
	onPicked: () => void;
}

/** A filter's values, each with how many results it would find. */
function getValueRows<T>(
	filters: CollectionFilters<T>,
	options: ValueRowsOptions<T>,
): Row[] {
	const { records, fieldId, nouns, onPicked } = options;
	const { fields, conditions, toggleValue } = filters;
	const field = fields.find(({ id }) => id === fieldId);
	if (!field) return [];
	const matchingOthers = records.filter((record) =>
		fields.every(
			({ id, getValue }) =>
				id === fieldId ||
				!conditions[id] ||
				conditions[id].includes(getValue(record)),
		),
	);
	return field.values.map((value) => {
		const count = matchingOthers.filter(
			(record) => field.getValue(record) === value,
		).length;
		const isOn = conditions[fieldId]?.includes(value);
		return {
			key: `value:${fieldId}:${value}`,
			group: `Filter by ${field.label}`,
			name: value,
			detail: `${isOn ? "On, " : ""}${countOf(count, ...nouns)}`,
			onPick: () => {
				toggleValue({ fieldId, value });
				onPicked();
			},
		};
	});
}

/** The ticked values as adjectives, such as "new or open clearance". */
const describeClashes = (filters: CollectionFilters<Clash>) =>
	filters.fields
		.filter(({ id }) => filters.conditions[id])
		.map((field) => describeValues(field, filters.conditions[field.id]))
		.join(" ")
		.toLowerCase();

// ----------------------------------------------------------------------------

interface FilterColumnProps<T> {
	ref: React.Ref<HTMLDivElement>;
	filters: CollectionFilters<T>;
	onClear: () => void;
}

function FilterColumn<T>(props: FilterColumnProps<T>) {
	const { ref, filters, onClear } = props;
	return (
		<div ref={ref} className={styles.column}>
			{filters.fields.map((field) => (
				<div key={field.id} data-field={field.id}>
					<FieldChecklist field={field} filters={filters} />
				</div>
			))}
			{Object.keys(filters.conditions).length > 0 && (
				<Button className={filterStyles.start} onClick={onClear}>
					Clear filters
				</Button>
			)}
		</div>
	);
}

interface FilterLineProps<T> {
	noun: string;
	filters: CollectionFilters<T>;
	countText: string;
}

/** The same button and chips as on the table, for when there is no column. */
function FilterLine<T>(props: FilterLineProps<T>) {
	const { noun, filters, countText } = props;
	const buttonRef = React.useRef<HTMLButtonElement>(null);
	return (
		<div className={styles.filterLine}>
			<FilterButton
				ref={buttonRef}
				noun={noun}
				filters={filters}
				countText={countText}
			/>
			<FilterChips
				filters={filters}
				countText={countText}
				filterButtonRef={buttonRef}
			/>
		</div>
	);
}

function KeyHint(props: { label: string; keys: string }) {
	const { label, keys } = props;
	return (
		<Typography
			variant="body-sm"
			color="textSecondary"
			render={<span />}
			className={styles.keyHint}
		>
			{label} <Key>{keys}</Key>
		</Typography>
	);
}

// ----------------------------------------------------------------------------

interface EmptyMessageProps {
	title: string;
	children?: React.ReactNode;
}

function EmptyMessage(props: EmptyMessageProps) {
	const { title, children } = props;
	return (
		<div className={styles.empty}>
			<Typography variant="subtitle-lg" render={<p />} color="textPrimary">
				{title}
			</Typography>
			{children && (
				<Typography render={<div />} color="textSecondary">
					{children}
				</Typography>
			)}
		</div>
	);
}

interface NoneOfKindProps {
	noun: string;
	words: string;
	/** How many results the other tabs have. */
	elsewhere: number;
}

function NoneOfKind(props: NoneOfKindProps) {
	const { noun, words, elsewhere } = props;
	return (
		<EmptyMessage title={`No ${noun} match “${words}”.`}>
			{elsewhere > 0
				? `The other tabs have ${countOf(elsewhere, "result", "results")}.`
				: "Check the spelling, or try a clash ID such as C-102."}
		</EmptyMessage>
	);
}

interface HiddenByFiltersProps {
	title: string;
	words: string;
	/** What matches without the filters, such as "1 clash does". */
	hidden: string;
	onClear: () => void;
}

function HiddenByFilters(props: HiddenByFiltersProps) {
	const { title, words, hidden, onClear } = props;
	return (
		<div>
			<EmptyMessage title={words ? `${title} match “${words}”.` : `${title}.`}>
				{words
					? `${hidden}, but your filters hide ${hidden.startsWith("1 ") ? "it" : "them"}.`
					: "Your filters hide everything."}
			</EmptyMessage>
			<Button className={styles.emptyAction} onClick={onClear}>
				Clear filters
			</Button>
		</div>
	);
}
