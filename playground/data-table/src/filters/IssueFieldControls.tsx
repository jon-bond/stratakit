/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// One control for each kind of issue field. All of them read and write the
// same string conditions as the checklists, so chips and headers stay in sync.
import * as React from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Chip from "@mui/material/Chip";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
	AssigneeList,
	DateRangeOnly,
	PriorityCheckbox,
	StatusDropdown,
} from "./ChoiceControls.tsx";
import { FieldChecklist } from "./FilterPopover.tsx";
import {
	datePresets,
	describeAccount,
	findAccounts,
	getAccount,
	getDateRange,
	rangeCondition,
} from "./issues.ts";

import type { Account, Issue } from "./issues.ts";
import type { IssueVariants } from "./issueVariants.ts";
import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

interface IssueFieldControlProps {
	field: FilterField<Issue>;
	filters: CollectionFilters<Issue>;
	/** The B choices of the Choices page. Without them, every choice is A. */
	variants?: IssueVariants;
}

/** The control a field needs, by its `kind`. */
function IssueFieldControl(props: IssueFieldControlProps) {
	const { field, filters, variants } = props;
	switch (field.kind) {
		case "assignee":
			return variants?.assignee === "list" ? (
				<AssigneeList field={field} filters={filters} />
			) : (
				<AssigneeFilter field={field} filters={filters} />
			);
		case "date":
			return variants?.date === "range" ? (
				<DateRangeOnly field={field} filters={filters} />
			) : (
				<DateFilter field={field} filters={filters} />
			);
		case "tri-state":
			return variants?.priority === "checkbox" ? (
				<PriorityCheckbox field={field} filters={filters} />
			) : (
				<TriStateFilter field={field} filters={filters} />
			);
		default:
			return variants?.status === "dropdown" ? (
				<StatusDropdown field={field} filters={filters} />
			) : (
				<FieldChecklist field={field} filters={filters} />
			);
	}
}

/**
 * Picks accounts by searching their name or login. Nothing is listed until
 * something is typed, because there are over a thousand accounts.
 */
function AssigneeFilter(props: IssueFieldControlProps) {
	const { field, filters } = props;
	const [input, setInput] = React.useState("");
	const [wantsOpen, setWantsOpen] = React.useState(false);
	const hintId = React.useId();

	const chosen = (filters.conditions[field.id] ?? [])
		.map(getAccount)
		.filter((account) => account !== undefined);
	const options = React.useMemo(() => findAccounts(input), [input]);

	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<Autocomplete<Account, true>
				multiple
				autoHighlight
				disableCloseOnSelect
				filterSelectedOptions
				// The chosen accounts are listed below the box, where each can be removed.
				renderValue={() => null}
				// The search is already done, so the list needs no filtering of its own.
				filterOptions={(all) => all}
				options={options}
				value={chosen}
				// Open only while there is something typed. Otherwise a hidden list would
				// take the first Escape, and the filter would seem not to close.
				open={wantsOpen && input !== ""}
				onOpen={() => setWantsOpen(true)}
				onClose={() => setWantsOpen(false)}
				inputValue={input}
				onInputChange={(_, text, reason) => {
					// Picking an option clears the box, so keep what was typed.
					if (reason !== "reset") setInput(text);
				}}
				onChange={(_, accounts) =>
					filters.setValues(
						field.id,
						accounts.map((account) => account.id),
					)
				}
				getOptionKey={(account) => account.id}
				getOptionLabel={describeAccount}
				isOptionEqualToValue={(a, b) => a.id === b.id}
				noOptionsText="No accounts found"
				renderOption={(optionProps, account) => {
					const { key, ...rest } = optionProps as typeof optionProps & {
						key: string;
					};
					return (
						<li key={key} {...rest}>
							<span className={styles.account}>
								<span>{account.name}</span>
								<Typography
									variant="body-sm"
									color="textSecondary"
									render={<span />}
								>
									{account.login}
								</Typography>
							</span>
						</li>
					);
				}}
				renderInput={(params) => (
					<TextField
						{...params}
						label={<span className={appStyles.visuallyHidden}>Account</span>}
						placeholder="Search name or login…"
						autoFocus
						slotProps={{
							...params.slotProps,
							htmlInput: {
								...params.slotProps.htmlInput,
								"aria-describedby": hintId,
							},
							input: {
								...params.slotProps.input,
								// StrataKit's element drops the first letters typed into a box
								// that is focused as it opens.
								component: "div",
							},
						}}
					/>
				)}
			/>
			<Typography id={hintId} variant="body-sm" color="textSecondary">
				Matches names and logins. Duplicate names have different logins.
			</Typography>
			{chosen.length > 0 && (
				<ul
					// Safari drops the list role when a list has no bullets.
					role="list"
					aria-label="Chosen accounts"
					className={styles.chipList}
				>
					{chosen.map((account) => (
						<li key={account.id}>
							<Chip
								variant="outlined"
								label={describeAccount(account)}
								deleteLabel="Remove"
								onDelete={() =>
									filters.setValues(
										field.id,
										chosen
											.filter(({ id }) => id !== account.id)
											.map(({ id }) => id),
									)
								}
							/>
						</li>
					))}
				</ul>
			)}
		</FormControl>
	);
}

const anyValue = "any";
const customValue = "custom";

/** Presets, or a custom range typed or picked in native date inputs. */
function DateFilter(props: IssueFieldControlProps) {
	const { field, filters } = props;
	const [condition] = filters.conditions[field.id] ?? [];
	const isPreset = datePresets.some((preset) => preset.id === condition);
	const [custom, setCustom] = React.useState(Boolean(condition) && !isPreset);
	const { from, to } = condition
		? getDateRange(condition)
		: { from: "", to: "" };

	const setRange = (range: { from: string; to: string }) =>
		filters.setValues(
			field.id,
			range.from || range.to ? [rangeCondition(range)] : [],
		);

	const value = custom ? customValue : isPreset ? condition : anyValue;
	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<RadioGroup
				value={value}
				onChange={(event) => {
					const next = event.target.value;
					setCustom(next === customValue);
					if (next === anyValue) filters.setValues(field.id, []);
					else if (next === customValue) {
						// A preset becomes the same range, which can then be edited.
						if (isPreset) setRange(getDateRange(condition));
					} else filters.setValues(field.id, [next]);
				}}
			>
				<FormControlLabel
					value={anyValue}
					label="Any time"
					control={<Radio />}
				/>
				{datePresets.map((preset) => (
					<FormControlLabel
						key={preset.id}
						value={preset.id}
						label={preset.label}
						control={<Radio />}
					/>
				))}
				<FormControlLabel
					value={customValue}
					label="Custom range"
					control={<Radio />}
				/>
			</RadioGroup>
			{custom && (
				<div className={styles.dateRange}>
					<TextField
						label="From"
						type="date"
						value={from}
						onChange={(event) => setRange({ from: event.target.value, to })}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { max: to || undefined },
						}}
					/>
					<TextField
						label="To"
						type="date"
						value={to}
						onChange={(event) => setRange({ from, to: event.target.value })}
						slotProps={{
							inputLabel: { shrink: true },
							htmlInput: { min: from || undefined },
						}}
					/>
				</div>
			)}
		</FormControl>
	);
}

/** Any is no condition, so it has no chip. */
function TriStateFilter(props: IssueFieldControlProps) {
	const { field, filters } = props;
	const [chosen] = filters.conditions[field.id] ?? [];
	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<RadioGroup
				row
				value={chosen ?? anyValue}
				onChange={(event) =>
					filters.setValues(
						field.id,
						event.target.value === anyValue ? [] : [event.target.value],
					)
				}
			>
				<FormControlLabel value={anyValue} label="Any" control={<Radio />} />
				{field.values.map((value) => (
					<FormControlLabel
						key={value}
						value={value}
						label={value}
						control={<Radio />}
					/>
				))}
			</RadioGroup>
		</FormControl>
	);
}

export { IssueFieldControl };
