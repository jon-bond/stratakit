/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { svgAddCircle } from "@stratakit/icons/add-circle";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgChevronUp } from "@stratakit/icons/chevron-up";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgPin } from "@stratakit/icons/pin";
import { svgSearch } from "@stratakit/icons/search";
import { Icon } from "@stratakit/mui";
import { DateRangeFields } from "../filters/ChoiceControls.tsx";
import { IssueFieldControl } from "../filters/IssueFieldControls.tsx";
import {
	accounts,
	getDateRange,
	issues,
	rangeCondition,
} from "../filters/issues.ts";
import { describeValues, getChosen } from "../filters/useCollectionFilters.ts";

import type { Filters } from "./model.ts";

import styles from "./tracker.module.css";

const assignees = accounts.filter((account) =>
	issues.some((issue) => issue.assignee === account.id),
);
const statuses = ["Open", "In review", "Closed", "Rejected"];

interface FilterPanelProps {
	onActivate: () => void;
	filters: Filters;
	pinned: boolean;
	onPin: () => void;
	onClose: () => void;
	field: string;
	onField: (id: string) => void;
	accountSearch: string;
	onAccountSearch: (text: string) => void;
}

/** Facet counts include the search and all conditions except the field being edited. */
export function FilterPanel(props: FilterPanelProps) {
	const {
		filters,
		pinned,
		onPin,
		onClose,
		field,
		onField,
		accountSearch,
		onAccountSearch,
	} = props;
	const { conditions, setValues } = filters;
	const count = Object.keys(conditions).length;
	const query = accountSearch.trim().toLowerCase();
	const options = assignees.filter(
		({ name, login }) =>
			name.toLowerCase().includes(query) || login.includes(query),
	);
	const heading = (id: string, label: string) => (
		<div className={styles.facetTitle}>
			<strong>{label}</strong>
			{conditions[id] && (
				<Button
					variant="text"
					color="primary"
					aria-label={`Clear ${label}`}
					onClick={() => setValues(id, [])}
				>
					Clear
				</Button>
			)}
		</div>
	);
	const choice = (id: string, value: string, label: React.ReactNode) => {
		const checked = getChosen(conditions, id).includes(value);
		return (
			<label key={value} className={styles.choice}>
				<Checkbox
					checked={checked}
					onChange={() => filters.toggleValue({ fieldId: id, value })}
				/>
				{label}
				<span className={styles.facetCount}>
					{filters.countMatching({ ...conditions, [id]: [value] })}
				</span>
			</label>
		);
	};
	const picker = field === "add" || field === "rule";
	return (
		<aside
			className={styles.panel}
			aria-label="Filters"
			onClickCapture={props.onActivate}
			onFocusCapture={props.onActivate}
		>
			<div className={styles.panelTitle}>
				<h2 id="panel-heading" tabIndex={-1}>
					{picker
						? field === "rule"
							? "Build a rule"
							: "Choose a field or shortcut"
						: "Filters"}
				</h2>
				{!picker && count > 0 && <span className={styles.badge}>{count}</span>}
				<div className={styles.spacer} />
				<IconButton
					className={styles.pin}
					label="Pin filters"
					aria-pressed={pinned}
					onClick={onPin}
				>
					<Icon href={svgPin} />
				</IconButton>
				<IconButton label="Close filters" onClick={onClose}>
					<Icon href={svgDismiss} />
				</IconButton>
			</div>
			{picker ? (
				<>
					<div className={styles.facet}>
						{filters.fields
							.filter(
								(item) =>
									field === "rule" ||
									item.id === "assignee" ||
									item.id === "status",
							)
							.map((item) => (
								<button
									key={item.id}
									type="button"
									className={styles.expand}
									onClick={() => onField(item.id)}
								>
									{item.label}
									<span>
										{describeValues(item, getChosen(conditions, item.id))}
									</span>
								</button>
							))}
					</div>
					{field === "add" && (
						<>
							<Priority filters={filters} />
							<strong>Open date</strong>
							<DateChoices filters={filters} />
							<FormControlLabel
								label="Open only"
								control={
									<Checkbox
										checked={
											conditions.status?.length === 1 &&
											conditions.status[0] === "Open"
										}
										onChange={(event) =>
											setValues("status", event.target.checked ? ["Open"] : [])
										}
									/>
								}
							/>
							<Button
								color="primary"
								variant="text"
								startIcon={<Icon href={svgAddCircle} />}
								onClick={() => onField("rule")}
							>
								Build a rule
							</Button>
						</>
					)}
					<Button variant="text" onClick={() => onField("")}>
						Back to filters
					</Button>
				</>
			) : (
				<>
					<div
						className={styles.facet}
						id="facet-status"
						tabIndex={-1}
						role="group"
						aria-label="Status"
					>
						{heading("status", "Status")}
						{statuses.map((value) => choice("status", value, value))}
					</div>
					<div
						className={styles.facet}
						id="facet-assignee"
						tabIndex={-1}
						role="group"
						aria-label="Assigned to"
					>
						{heading("assignee", "Assigned to")}
						<TextField
							value={accountSearch}
							onChange={(event) => onAccountSearch(event.target.value)}
							placeholder="Search name or login"
							slotProps={{
								htmlInput: { "aria-label": "Search accounts" },
								input: {
									startAdornment: (
										<InputAdornment position="start">
											<Icon href={svgSearch} />
										</InputAdornment>
									),
									endAdornment: accountSearch && (
										<IconButton
											size="small"
											label="Clear account search"
											onClick={() => onAccountSearch("")}
										>
											<Icon href={svgDismiss} />
										</IconButton>
									),
								},
							}}
						/>
						<div className={styles.accounts}>
							{options.map((account) =>
								choice(
									"assignee",
									account.id,
									<span>
										{account.name}
										<small>{account.login}</small>
									</span>,
								),
							)}
							{!options.length && (
								<span className={styles.muted}>No matching accounts</span>
							)}
						</div>
					</div>
					<div>
						{filters.fields
							.filter(
								(item) => item.kind === "date" || item.kind === "tri-state",
							)
							.map((item) => {
								const expanded = field === item.id;
								return (
									<div
										key={item.id}
										className={styles.more}
										id={`facet-${item.id}`}
										tabIndex={-1}
									>
										<button
											type="button"
											className={styles.expand}
											aria-expanded={expanded}
											onClick={() => onField(expanded ? "" : item.id)}
										>
											{item.label}
											<span>
												{describeValues(item, getChosen(conditions, item.id))}
											</span>
											<Icon href={expanded ? svgChevronUp : svgChevronDown} />
										</button>
										{expanded &&
											(item.kind === "date" ? (
												<DateChoices filters={filters} />
											) : (
												<Priority filters={filters} />
											))}
									</div>
								);
							})}
						<div className={styles.more}>
							<Button
								color="primary"
								variant="text"
								startIcon={<Icon href={svgAddCircle} />}
								onClick={() => onField("rule")}
							>
								Build a rule
							</Button>
						</div>
					</div>
				</>
			)}
		</aside>
	);
}

function Priority(props: { filters: Filters }) {
	const { filters } = props;
	const field = filters.fields.find((item) => item.id === "highPriority");
	if (!field) return null;
	return <IssueFieldControl filters={filters} field={field} />;
}

function DateChoices(props: { filters: Filters }) {
	const { filters } = props;
	const value = filters.conditions.opened?.[0] ?? "";
	const [custom, setCustom] = React.useState(false);
	const showRange = custom || value.includes("..");
	const range = value ? getDateRange(value) : { from: "", to: "" };
	return (
		<div className={styles.dates}>
			<div className={styles.row}>
				{[
					["", "Any time"],
					["last-7", "7 days"],
					["last-30", "30 days"],
					["custom", "Custom"],
				].map(([id, label]) => (
					<Button
						key={id}
						size="small"
						variant="outlined"
						aria-pressed={showRange ? id === "custom" : value === id}
						onClick={() => {
							setCustom(id === "custom");
							if (id !== "custom") filters.setValues("opened", id ? [id] : []);
							else if (value)
								filters.setValues("opened", [rangeCondition(range)]);
						}}
					>
						{label}
					</Button>
				))}
			</div>
			{showRange && (
				<DateRangeFields
					range={range}
					onChange={(next) =>
						filters.setValues(
							"opened",
							next.from || next.to ? [rangeCondition(next)] : [],
						)
					}
				/>
			)}
		</div>
	);
}
