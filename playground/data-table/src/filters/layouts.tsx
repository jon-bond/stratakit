/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Three ways to show the same clashes. None of them filters anything itself.
import * as React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { svgFilter } from "@stratakit/icons/filter";
import { Icon } from "@stratakit/mui";
import {
	createColumnHelper,
	FlexRender,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import { TableScroller } from "../TableScroller.tsx";
import { FieldChecklist, FilterPopover } from "./FilterPopover.tsx";

import type { Clash } from "./clashes.ts";
import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, Clash>();
const columns = columnHelper.columns([
	columnHelper.accessor("id", { header: "ID" }),
	columnHelper.accessor("elements", { header: "Element pair" }),
	columnHelper.accessor("status", { header: "Status" }),
	columnHelper.accessor("type", { header: "Type" }),
]);

interface ClashTableProps {
	filters: CollectionFilters<Clash>;
	labelledBy: string;
	countText: string;
	/** Hiding a column doesn't remove its filter. */
	hideType: boolean;
}

export function ClashTable(props: ClashTableProps) {
	const { filters, labelledBy, countText, hideType } = props;

	const visibleColumns = React.useMemo(
		() =>
			columns.filter(
				(column) =>
					!hideType ||
					!("accessorKey" in column) ||
					column.accessorKey !== "type",
			),
		[hideType],
	);

	// The table gets only the rows that match, and knows nothing about filters.
	const table = useTable({
		features,
		columns: visibleColumns,
		data: filters.matches,
		getRowId: (clash) => clash.id,
	});

	return (
		<TableScroller labelledBy={labelledBy}>
			<Table aria-labelledby={labelledBy}>
				<TableHead>
					{table.getHeaderGroups().map((group) => (
						<TableRow key={group.id}>
							{group.headers.map((header) => {
								const field = filters.fields.find(
									({ id }) => id === header.column.id,
								);
								return (
									<TableCell key={header.id} className={appStyles.headerCell}>
										{field ? (
											<FieldHeader
												field={field}
												filters={filters}
												countText={countText}
											/>
										) : (
											<FlexRender header={header} />
										)}
									</TableCell>
								);
							})}
						</TableRow>
					))}
				</TableHead>
				<TableBody>
					{table.getRowModel().rows.map((row) => (
						<TableRow key={row.id}>
							{row.getAllCells().map((cell) =>
								cell.column.id === "id" ? (
									<TableCell
										key={cell.id}
										render={<th />}
										scope="row"
										className={styles.idCell}
									>
										<FlexRender cell={cell} />
									</TableCell>
								) : (
									<TableCell key={cell.id}>
										<FlexRender cell={cell} />
									</TableCell>
								),
							)}
						</TableRow>
					))}
				</TableBody>
			</Table>
		</TableScroller>
	);
}

interface FieldHeaderProps<T> {
	field: FilterField<T>;
	filters: CollectionFilters<T>;
	countText: string;
	/** Draws the field's control. Without it, the field is a checklist. */
	renderField?: (field: FilterField<T>) => React.ReactNode;
}

/** A column title with a button that opens that field's filter. */
export function FieldHeader<T>(props: FieldHeaderProps<T>) {
	const { field, filters, countText, renderField } = props;
	const [anchorEl, setAnchorEl] = React.useState<Element | null>(null);
	const filtered = Boolean(filters.conditions[field.id]);
	return (
		<span className={styles.fieldHeader}>
			{/* In words, so the icon's colour is never the only sign. */}
			{filtered ? `${field.label} (filtered)` : field.label}
			<IconButton
				label={`Filter ${field.label.toLowerCase()}`}
				size="small"
				color={filtered ? "primary" : undefined}
				aria-haspopup="dialog"
				aria-expanded={Boolean(anchorEl)}
				onClick={(event) => setAnchorEl(event.currentTarget)}
			>
				<Icon href={svgFilter} />
			</IconButton>
			<FilterPopover
				open={Boolean(anchorEl)}
				anchorEl={anchorEl}
				onClose={() => setAnchorEl(null)}
				countText={countText}
				aria-label={`${field.label} filter`}
			>
				{renderField?.(field) ?? (
					<FieldChecklist field={field} filters={filters} />
				)}
			</FilterPopover>
		</span>
	);
}

// ----------------------------------------------------------------------------

export interface FieldValueOptions {
	/** Whether values are shown with their field's name. */
	fieldNames: boolean;
	/** Whether a filtered field says so beside every record. */
	markFiltered: boolean;
}

interface ClashItemsProps extends FieldValueOptions {
	filters: CollectionFilters<Clash>;
	labelledBy: string;
	headingLevel: 3 | 5;
}

export function ClashCards(props: ClashItemsProps) {
	const { filters, labelledBy, headingLevel, ...options } = props;
	const baseId = React.useId();
	return (
		// Safari drops the list role when a list has no bullets.
		<ul role="list" aria-labelledby={labelledBy} className={styles.cards}>
			{filters.matches.map((clash) => {
				const titleId = `${baseId}-${clash.id}`;
				return (
					<li key={clash.id}>
						<Card
							render={<article aria-labelledby={titleId} />}
							className={styles.card}
						>
							<CardContent className={styles.cardContent}>
								<Typography
									id={titleId}
									variant="subtitle-lg"
									render={headingLevel === 3 ? <h3 /> : <h5 />}
									color="textPrimary"
								>
									{clash.id}
								</Typography>
								<Typography>{clash.elements}</Typography>
								<FieldValues clash={clash} filters={filters} {...options} />
							</CardContent>
						</Card>
					</li>
				);
			})}
		</ul>
	);
}

export function ClashList(props: Omit<ClashItemsProps, "headingLevel">) {
	const { filters, labelledBy, ...options } = props;
	return (
		<List aria-labelledby={labelledBy} role="list">
			{filters.matches.map((clash) => (
				<ListItem key={clash.id} className={styles.listItem}>
					<Typography render={<strong />} className={styles.listId}>
						{clash.id}
					</Typography>
					<Typography render={<span />} className={styles.listElements}>
						{clash.elements}
					</Typography>
					<FieldValues clash={clash} filters={filters} {...options} />
				</ListItem>
			))}
		</List>
	);
}

interface FieldValuesProps extends FieldValueOptions {
	clash: Clash;
	filters: CollectionFilters<Clash>;
}

/** Cards and lists have no column headers, so each value says what it is. */
function FieldValues(props: FieldValuesProps) {
	const { clash, filters, fieldNames, markFiltered } = props;
	return (
		<dl
			className={`${styles.fieldValues} ${fieldNames ? "" : styles.fieldTags}`}
		>
			{filters.fields.map((field) => (
				<div key={field.id}>
					<dt className={fieldNames ? undefined : appStyles.visuallyHidden}>
						{field.label}
						{markFiltered && filters.conditions[field.id] && " (filtered)"}:{" "}
					</dt>
					<dd>
						{fieldNames ? (
							field.getValue(clash)
						) : (
							<Chip size="small" label={field.getValue(clash)} />
						)}
					</dd>
				</div>
			))}
		</dl>
	);
}
