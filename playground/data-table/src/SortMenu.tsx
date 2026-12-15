/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Popover from "@mui/material/Popover";
import Select from "@mui/material/Select";
import { svgSorting } from "@stratakit/icons/sorting";
import { Icon } from "@stratakit/mui";

import type { SortingState } from "@tanstack/react-table";

import styles from "./App.module.css";

interface SortMenuProps {
	columns: { id: string; label: string }[];
	sorting: SortingState;
	onSortingChange: (sorting: SortingState) => void;
}

const NONE = "";

export function SortMenu(props: SortMenuProps) {
	const { columns, sorting, onSortingChange } = props;

	const [anchorEl, setAnchorEl] = React.useState<HTMLButtonElement | null>(
		null,
	);
	const [open, setOpen] = React.useState(false);

	const [first, second] = sorting;
	const columnOptions = columns.map(({ id, label }) => ({ value: id, label }));

	const changeFirst = (id: string) => {
		if (id === second?.id) {
			// Both levels can't use one column, so they trade places.
			onSortingChange([second, first]);
			return;
		}
		const next = { id, desc: first?.desc ?? false };
		onSortingChange(second ? [next, second] : [next]);
	};

	const changeSecond = (id: string) => {
		onSortingChange(
			id === NONE ? [first] : [first, { id, desc: second?.desc ?? false }],
		);
	};

	return (
		<>
			{/* Icon only, like the buttons in DataGrid's toolbar. */}
			<IconButton
				ref={setAnchorEl}
				label="Sort"
				aria-haspopup="dialog"
				aria-expanded={open}
				onClick={() => setOpen(true)}
			>
				<Icon href={svgSorting} />
			</IconButton>
			<Popover
				open={open}
				anchorEl={anchorEl}
				onClose={() => setOpen(false)}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
				slotProps={{
					paper: { "aria-label": "Sort" },
				}}
			>
				<div className={styles.sortMenu}>
					<SortSelect
						label="Sort by"
						value={first?.id ?? NONE}
						options={columnOptions}
						onChange={changeFirst}
					/>
					<OrderSelect
						context="sort by"
						desc={first?.desc ?? false}
						onChange={(desc) =>
							onSortingChange(
								second ? [{ ...first, desc }, second] : [{ ...first, desc }],
							)
						}
					/>
					<SortSelect
						label="Then by"
						value={second?.id ?? NONE}
						options={[
							{ value: NONE, label: "None" },
							...columnOptions.filter(({ value }) => value !== first?.id),
						]}
						onChange={changeSecond}
					/>
					<OrderSelect
						context="then by"
						desc={second?.desc ?? false}
						disabled={!second}
						onChange={(desc) => onSortingChange([first, { ...second, desc }])}
					/>
				</div>
			</Popover>
		</>
	);
}

interface OrderSelectProps {
	/** Hidden suffix, so the two "Order" fields have different names. */
	context: string;
	desc: boolean;
	disabled?: boolean;
	onChange: (desc: boolean) => void;
}

function OrderSelect(props: OrderSelectProps) {
	const { context, desc, disabled, onChange } = props;
	return (
		<SortSelect
			label={
				<>
					Order<span className={styles.visuallyHidden}> for {context}</span>
				</>
			}
			value={desc ? "desc" : "asc"}
			disabled={disabled}
			options={[
				{ value: "asc", label: "Ascending" },
				{ value: "desc", label: "Descending" },
			]}
			onChange={(value) => onChange(value === "desc")}
		/>
	);
}

interface SortSelectProps {
	label: React.ReactNode;
	value: string;
	options: { value: string; label: string }[];
	disabled?: boolean;
	onChange: (value: string) => void;
}

function SortSelect(props: SortSelectProps) {
	const { label, value, options, disabled, onChange } = props;
	const labelId = React.useId();
	return (
		<FormControl disabled={disabled}>
			<InputLabel id={labelId}>{label}</InputLabel>
			<Select
				labelId={labelId}
				value={value}
				displayEmpty
				onChange={(event) => onChange(String(event.target.value))}
			>
				{options.map((option) => (
					<MenuItem key={option.value} value={option.value}>
						{option.label}
					</MenuItem>
				))}
			</Select>
		</FormControl>
	);
}
