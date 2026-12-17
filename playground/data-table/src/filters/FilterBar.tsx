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
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgFilter } from "@stratakit/icons/filter";
import { svgSearch } from "@stratakit/icons/search";
import { Icon } from "@stratakit/mui";
import { FieldChecklist, FilterPopover } from "./FilterPopover.tsx";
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
	/** Draws every field's controls at once, in place of `renderField`. */
	renderFields?: (fields: FilterField<T>[]) => React.ReactNode;
}

export function FilterButton<T>(props: FilterButtonProps<T>) {
	const { ref, noun, filters, countText, renderField, renderFields } = props;
	const [anchorEl, setAnchorEl] = React.useState<Element | null>(null);
	const headingId = React.useId();
	// Fields, not ticks, so the number matches the chips.
	const count = Object.keys(filters.conditions).length;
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
			>
				<div>
					<Typography
						id={headingId}
						variant="subtitle-md"
						render={<h2 />}
						className={appStyles.heading}
					>
						Filter {noun}
					</Typography>
					<Typography color="textSecondary">
						Any value within a field, all fields together.
					</Typography>
				</div>
				{renderFields
					? renderFields(filters.fields)
					: filters.fields.map((field) => (
							<React.Fragment key={field.id}>
								{renderField?.(field) ?? (
									<FieldChecklist field={field} filters={filters} />
								)}
							</React.Fragment>
						))}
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
