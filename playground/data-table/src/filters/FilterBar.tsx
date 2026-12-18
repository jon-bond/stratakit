/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { flushSync } from "react-dom";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgFilter } from "@stratakit/icons/filter";
import { svgSearch } from "@stratakit/icons/search";
import { Icon } from "@stratakit/mui";
import {
	FieldAutoFocusContext,
	FieldChecklist,
	FilterPopover,
} from "./FilterPopover.tsx";
import { describeValues, getChosen } from "./useCollectionFilters.ts";
import { findShortcut, useFindShortcut } from "./useFindShortcut.ts";

import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

interface SearchFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	/** Whether ⌘F or Ctrl+F comes here. At most one field on a page. */
	shortcut: boolean;
}

export function SearchField(props: SearchFieldProps) {
	const { label, value, onChange, shortcut } = props;
	const inputRef = React.useRef<HTMLInputElement>(null);
	useFindShortcut(inputRef, shortcut);

	return (
		<TextField
			className={styles.search}
			label={<span className={appStyles.visuallyHidden}>{label}</span>}
			placeholder={`${label}…`}
			type="search"
			value={value}
			onChange={(event) => onChange(event.target.value)}
			inputRef={inputRef}
			slotProps={{
				htmlInput: {
					"aria-keyshortcuts": shortcut ? findShortcut.aria : undefined,
				},
				input: {
					startAdornment: (
						<InputAdornment position="start">
							<Icon href={svgSearch} />
						</InputAdornment>
					),
					endAdornment: value ? (
						<InputAdornment position="end">
							<IconButton
								label="Clear search"
								size="small"
								onClick={() => {
									onChange("");
									inputRef.current?.focus();
								}}
							>
								<Icon href={svgDismiss} />
							</IconButton>
						</InputAdornment>
					) : (
						shortcut && (
							<InputAdornment position="end" className={styles.shortcut}>
								<Typography variant="body-sm" render={<kbd />} aria-hidden>
									{findShortcut.label}
								</Typography>
							</InputAdornment>
						)
					),
				},
			}}
		/>
	);
}

interface QuickFilterProps<T> {
	label: string;
	filters: CollectionFilters<T>;
	fieldId: string;
	value: string;
}

/**
 * A shortcut to one condition, not a condition of its own. It is ticked whenever
 * the field has exactly this value, however that came about.
 */
export function QuickFilter<T>(props: QuickFilterProps<T>) {
	const { label, filters, fieldId, value } = props;
	const chosen = getChosen(filters.conditions, fieldId);
	const checked = chosen.length === 1 && chosen[0] === value;
	return (
		<FormControlLabel
			className={styles.quickFilter}
			label={label}
			control={
				<Checkbox
					checked={checked}
					onChange={() => filters.setValues(fieldId, checked ? [] : [value])}
				/>
			}
		/>
	);
}

interface FilterButtonProps<T> {
	ref: React.Ref<HTMLButtonElement>;
	/** What is being filtered, such as "clashes". */
	noun: string;
	filters: CollectionFilters<T>;
	countText: string;
	/** Draws one field's control. Without it, a field is a checklist. */
	renderField?: (field: FilterField<T>) => React.ReactNode;
	/**
	 * Wraps every field's controls at once, such as in one draft. `layout` lays
	 * out the controls that `renderField` draws, in tabs when there are any.
	 */
	renderFields?: (
		fields: FilterField<T>[],
		layout: (
			renderField: (field: FilterField<T>) => React.ReactNode,
		) => React.ReactNode,
	) => React.ReactNode;
	/** Groups the fields in tabs. Without it, the fields are in one column. */
	tabs?: FilterTab[];
}

export function FilterButton<T>(props: FilterButtonProps<T>) {
	const { ref, noun, filters, countText, renderField, renderFields, tabs } =
		props;
	const [anchorEl, setAnchorEl] = React.useState<Element | null>(null);
	const headingId = React.useId();
	// Fields, not ticks, so the number matches the chips.
	const count = Object.keys(filters.conditions).length;

	const layout = (render: (field: FilterField<T>) => React.ReactNode) =>
		tabs ? (
			<FilterTabs tabs={tabs} fields={filters.fields} renderField={render} />
		) : (
			filters.fields.map((field) => (
				<React.Fragment key={field.id}>{render(field)}</React.Fragment>
			))
		);
	const heading = (
		<Typography
			id={headingId}
			variant="subtitle-md"
			render={<h2 />}
			className={tabs ? appStyles.visuallyHidden : appStyles.heading}
		>
			Filter {noun}
		</Typography>
	);

	return (
		<>
			<Button
				ref={ref}
				startIcon={<Icon href={svgFilter} />}
				aria-haspopup="dialog"
				aria-expanded={Boolean(anchorEl)}
				onClick={(event) => setAnchorEl(event.currentTarget)}
			>
				{count ? `Filter (${count})` : "Filter"}
			</Button>
			<FilterPopover
				open={Boolean(anchorEl)}
				anchorEl={anchorEl}
				onClose={() => setAnchorEl(null)}
				align="right"
				countText={countText}
				aria-labelledby={headingId}
				flush={Boolean(tabs)}
			>
				{/* The tabs say enough, so the heading only names the dialog. */}
				{tabs ? (
					heading
				) : (
					<div>
						{heading}
						<Typography color="textSecondary">
							Any value within a field, all fields together.
						</Typography>
					</div>
				)}
				{renderFields
					? renderFields(filters.fields, layout)
					: layout(
							(field) =>
								renderField?.(field) ?? (
									<FieldChecklist field={field} filters={filters} />
								),
						)}
				{count > 0 && (
					<Button
						variant="text"
						className={styles.start}
						onClick={() => {
							filters.clearConditions();
							setAnchorEl(null);
						}}
					>
						Clear filters
					</Button>
				)}
			</FilterPopover>
		</>
	);
}

export interface FilterTab {
	/** The tab's name. */
	label: string;
	/** Leads the tab's panel, saying what its fields do. */
	title: string;
	fieldIds: string[];
}

interface FilterTabsProps<T> {
	tabs: FilterTab[];
	fields: FilterField<T>[];
	renderField: (field: FilterField<T>) => React.ReactNode;
}

/** A tab for each group of fields, which sit side by side in its panel. */
function FilterTabs<T>(props: FilterTabsProps<T>) {
	const { tabs, fields, renderField } = props;
	const [selected, setSelected] = React.useState(0);
	const baseId = React.useId();
	const tab = tabs[selected];
	const tabFields = fields.filter((field) => tab.fieldIds.includes(field.id));
	return (
		<div className={styles.filterTabs}>
			<Tabs
				size="small"
				value={selected}
				onChange={(_, value: number) => setSelected(value)}
				className={styles.filterTabList}
			>
				{tabs.map(({ label }, index) => (
					<Tab
						key={label}
						label={label}
						id={`${baseId}-tab${index}`}
						aria-controls={`${baseId}-panel`}
					/>
				))}
			</Tabs>
			<div
				role="tabpanel"
				id={`${baseId}-panel`}
				aria-labelledby={`${baseId}-tab${selected}`}
				className={styles.filterTabPanel}
			>
				<Typography render={<p />}>{tab.title}</Typography>
				{/* Arrow keys move between the tabs, so a control mustn't take focus from them. */}
				<FieldAutoFocusContext.Provider value={false}>
					<div
						className={
							tabFields.length > 1 ? styles.filterColumns : styles.filterSingle
						}
					>
						{tabFields.map((field) => (
							<React.Fragment key={field.id}>
								{renderField(field)}
							</React.Fragment>
						))}
					</div>
				</FieldAutoFocusContext.Provider>
			</div>
		</div>
	);
}

interface FilterChipsProps<T> {
	filters: CollectionFilters<T>;
	countText: string;
	/** Takes focus when the chip or button that had it goes away. */
	filterButtonRef: React.RefObject<HTMLButtonElement | null>;
	/** Draws one field's control. Without it, a field is a checklist. */
	renderField?: (field: FilterField<T>) => React.ReactNode;
	/** One chip for each chosen value, not one for each field. */
	chipPerValue?: boolean;
}

export function FilterChips<T>(props: FilterChipsProps<T>) {
	const {
		filters,
		countText,
		filterButtonRef,
		renderField,
		chipPerValue = false,
	} = props;
	const listRef = React.useRef<HTMLUListElement>(null);

	const [editing, setEditing] = React.useState<{
		field: FilterField<T>;
		anchorEl: Element;
	} | null>(null);
	const [open, setOpen] = React.useState(false);

	// Unticking the last value would remove the chip its own list hangs from, so
	// the chip stays until the list closes.
	const shown = filters.fields.filter(
		(field) => filters.conditions[field.id] || field.id === editing?.field.id,
	);
	if (!shown.length) return null;

	// A chip for each field, or for each value of each field.
	const items = shown.flatMap((field) => {
		const chosen = getChosen(filters.conditions, field.id);
		if (!chipPerValue) return [{ field, values: chosen }];
		const ordered = field.values.length
			? field.values.filter((value) => chosen.includes(value))
			: chosen;
		return ordered.map((value) => ({ field, values: [value] }));
	});

	const remove = (opts: { field: FilterField<T>; values: string[] }) => {
		const { field, values } = opts;
		const index = items.findIndex(
			(item) => item.field === field && item.values[0] === values[0],
		);
		flushSync(() =>
			filters.setValues(
				field.id,
				getChosen(filters.conditions, field.id).filter(
					(value) => !values.includes(value),
				),
			),
		);
		const labels = listRef.current?.querySelectorAll<HTMLElement>(
			"li button:first-of-type",
		);
		const next = labels?.[Math.min(index, labels.length - 1)];
		(next ?? filterButtonRef.current)?.focus();
	};

	return (
		<div className={styles.chips}>
			<ul
				ref={listRef}
				// Safari drops the list role when a list has no bullets.
				role="list"
				aria-label="Filters that are on"
				className={styles.chipList}
			>
				{items.map((item) => (
					<li key={`${item.field.id}/${chipPerValue ? item.values[0] : ""}`}>
						<Chip
							variant="outlined"
							label={`${item.field.label}: ${describeValues(item.field, item.values)}`}
							deleteLabel="Remove"
							onClick={(event) => {
								setEditing({
									field: item.field,
									// A chip for one value goes when its value is unticked, and
									// the list can't hang from a chip that is gone.
									anchorEl: chipPerValue
										? (listRef.current ?? event.currentTarget)
										: event.currentTarget,
								});
								setOpen(true);
							}}
							onDelete={() => remove(item)}
						/>
					</li>
				))}
			</ul>
			<Button
				variant="text"
				onClick={() => {
					filters.clearConditions();
					filterButtonRef.current?.focus();
				}}
			>
				Clear filters
			</Button>
			<FilterPopover
				open={open}
				anchorEl={editing?.anchorEl ?? null}
				onClose={() => setOpen(false)}
				onClosed={() => {
					const emptied = editing && !filters.conditions[editing.field.id];
					setEditing(null);
					if (emptied) filterButtonRef.current?.focus();
				}}
				countText={countText}
				aria-label={editing ? `${editing.field.label} filter` : undefined}
			>
				{editing &&
					(renderField?.(editing.field) ?? (
						<FieldChecklist field={editing.field} filters={filters} />
					))}
			</FilterPopover>
		</div>
	);
}
