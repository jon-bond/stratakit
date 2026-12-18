/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The B controls of the Choices page. Like the A controls, they read and write
// the same string conditions, so chips and headers stay in sync.
import * as React from "react";
import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
	accounts,
	describeAccount,
	getDateRange,
	rangeCondition,
} from "./issues.ts";
import { getChosen } from "./useCollectionFilters.ts";

import type { Issue } from "./issues.ts";
import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./choices.module.css";

interface ChoiceControlProps {
	field: FilterField<Issue>;
	filters: CollectionFilters<Issue>;
}

/** Status in a menu, which hides the values until it opens. */
export function StatusDropdown(props: ChoiceControlProps) {
	const { field, filters } = props;
	const chosen = getChosen(filters.conditions, field.id);
	return (
		<TextField
			select
			label={<span className={appStyles.visuallyHidden}>{field.label}</span>}
			value={chosen}
			onChange={(event) => {
				const value = event.target.value as unknown as string[];
				filters.setValues(
					field.id,
					field.values.filter((v) => value.includes(v)),
				);
			}}
			slotProps={{
				select: {
					multiple: true,
					displayEmpty: true,
					renderValue: (selected) =>
						(selected as string[]).length
							? (selected as string[]).join(", ")
							: `${field.label}: any`,
				},
			}}
		>
			{field.values.map((value) => (
				<MenuItem key={value} value={value}>
					{value}
				</MenuItem>
			))}
		</TextField>
	);
}

/** Every account in a scrolling checklist. The search narrows it. */
export function AssigneeList(props: ChoiceControlProps) {
	const { field, filters } = props;
	const [search, setSearch] = React.useState("");
	const chosen = getChosen(filters.conditions, field.id);
	const text = search.trim().toLowerCase();
	const shown = React.useMemo(
		() =>
			text
				? accounts.filter(
						(a) =>
							a.name.toLowerCase().includes(text) ||
							a.login.toLowerCase().includes(text),
					)
				: accounts,
		[text],
	);
	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<TextField
				type="search"
				placeholder="Search name or login…"
				label={
					<span className={appStyles.visuallyHidden}>Search accounts</span>
				}
				value={search}
				onChange={(event) => setSearch(event.target.value)}
				autoFocus
			/>
			<div className={styles.accountList}>
				{shown.map((account) => (
					<FormControlLabel
						key={account.id}
						label={describeAccount(account)}
						control={
							<Checkbox
								checked={chosen.includes(account.id)}
								onChange={() =>
									filters.toggleValue({ fieldId: field.id, value: account.id })
								}
							/>
						}
					/>
				))}
				{shown.length === 0 && (
					<Typography color="textSecondary">No accounts found</Typography>
				)}
			</div>
		</FormControl>
	);
}

/** High priority is one checkbox. Unticked is Any, so No can't be asked for. */
export function PriorityCheckbox(props: ChoiceControlProps) {
	const { field, filters } = props;
	const [chosen] = getChosen(filters.conditions, field.id);
	const checked = chosen === "Yes";
	return (
		<FormControlLabel
			label="High priority only"
			control={
				<Checkbox
					checked={checked}
					onChange={() => filters.setValues(field.id, checked ? [] : ["Yes"])}
				/>
			}
		/>
	);
}

/** Both ends are ISO dates, or empty for no limit. */
export interface DateRange {
	from: string;
	to: string;
}

interface DateRangeFieldsProps {
	range: DateRange;
	onChange: (range: DateRange) => void;
}

/** The From and To date boxes. Each limits the other. */
export function DateRangeFields(props: DateRangeFieldsProps) {
	const { range, onChange } = props;
	const { from, to } = range;
	return (
		<>
			<TextField
				label="From"
				type="date"
				value={from}
				onChange={(event) => onChange({ from: event.target.value, to })}
				slotProps={{
					inputLabel: { shrink: true },
					htmlInput: { max: to || undefined },
				}}
			/>
			<TextField
				label="To"
				type="date"
				value={to}
				onChange={(event) => onChange({ from, to: event.target.value })}
				slotProps={{
					inputLabel: { shrink: true },
					htmlInput: { min: from || undefined },
				}}
			/>
		</>
	);
}

/** Two date boxes, with no presets. */
export function DateRangeOnly(props: ChoiceControlProps) {
	const { field, filters } = props;
	const [condition] = getChosen(filters.conditions, field.id);
	const range = condition ? getDateRange(condition) : { from: "", to: "" };
	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<DateRangeFields
				range={range}
				onChange={(next) =>
					filters.setValues(
						field.id,
						next.from || next.to ? [rangeCondition(next)] : [],
					)
				}
			/>
		</FormControl>
	);
}
