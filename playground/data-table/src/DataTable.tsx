/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Checkbox from "@mui/material/Checkbox";
import IconButton from "@mui/material/IconButton";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TableSortLabel from "@mui/material/TableSortLabel";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgChevronRight } from "@stratakit/icons/chevron-right";
import { Icon } from "@stratakit/mui";
import {
	createColumnHelper,
	createExpandedRowModel,
	createSortedRowModel,
	FlexRender,
	functionalUpdate,
	rowExpandingFeature,
	rowSelectionFeature,
	rowSortingFeature,
	sortFn_basic,
	sortFn_text,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import { models } from "./data.ts";
import { SortMenu } from "./SortMenu.tsx";
import { TableScroller } from "./TableScroller.tsx";

import type {
	ExpandedState,
	Header,
	Row,
	RowSelectionState,
	SortingState,
} from "@tanstack/react-table";
import type { Model } from "./data.ts";

import styles from "./App.module.css";

const features = tableFeatures({
	rowExpandingFeature,
	rowSelectionFeature,
	rowSortingFeature,
	expandedRowModel: createExpandedRowModel(),
	sortedRowModel: createSortedRowModel(),
	sortFns: { basic: sortFn_basic, text: sortFn_text },
});

type Features = typeof features;

const columnLabels: Record<string, string> = {
	name: "Name",
	status: "Status",
	elements: "Elements",
	modified: "Last modified",
};

const sortableColumns = Object.entries(columnLabels).map(([id, label]) => ({
	id,
	label,
}));

const numberFormatter = new Intl.NumberFormat("en-US");

const columnHelper = createColumnHelper<Features, Model>();

const columns = columnHelper.columns([
	columnHelper.accessor("name", { header: columnLabels.name, sortFn: "text" }),
	columnHelper.accessor("status", {
		header: columnLabels.status,
		sortFn: "text",
	}),
	columnHelper.accessor("elements", {
		header: columnLabels.elements,
		sortFn: "basic",
		cell: ({ getValue }) => numberFormatter.format(getValue()),
	}),
	columnHelper.accessor("modified", {
		header: columnLabels.modified,
		sortFn: "text",
	}),
]);

type ColumnId = "name" | "status" | "elements" | "modified";

const defaultColumns: ColumnId[] = ["name", "status", "elements", "modified"];
const defaultExpanded: ExpandedState = { structural: true, columns: true };
const defaultSorting: SortingState = [
	{ id: "status", desc: false },
	{ id: "elements", desc: true },
];
const defaultSelection: RowSelectionState = {
	columns: true,
	"concrete-columns": true,
	"steel-columns": true,
};

/**
 * Props exist so the playground can compare options. The defaults are the
 * current choices, and the opening state of the "final design" board.
 */
export interface DataTableProps {
	/** ID of a heading that tells this table apart from others on the page. */
	labelledBy?: string;
	data?: Model[];
	visibleColumns?: ColumnId[];
	initialExpanded?: ExpandedState;
	initialSelection?: RowSelectionState;
	/** Defaults to status, then elements. Columns that aren't visible are dropped. */
	initialSorting?: SortingState;
	/** How a second sort column is added. "single" means it can't be. */
	sortMode?: "menu" | "shift" | "single";
	/** Set to `false` to leave out the checkboxes, row click and count. */
	selectable?: boolean;
	/** Whether clicking anywhere on a row selects it. */
	rowClick?: boolean;
	/** Which selected rows the count includes. */
	countMode?: "all" | "leaves";
	/** Whether a partly selected parent gets the selected fill. */
	fillPartial?: boolean;
	/** Space token used for each level of indent: 6px, 16px or 28px. */
	indent?: "150" | "400" | "700";
}

export function DataTable(props: DataTableProps) {
	const {
		labelledBy,
		data = models,
		visibleColumns = defaultColumns,
		initialExpanded = defaultExpanded,
		initialSelection = defaultSelection,
		initialSorting = defaultSorting,
		sortMode = "menu",
		selectable = true,
		rowClick = true,
		countMode = "all",
		fillPartial = false,
		indent = "400",
	} = props;

	const captionId = React.useId();
	const tableLabel = labelledBy ? `${labelledBy} ${captionId}` : captionId;

	const [sorting, setSorting] = React.useState<SortingState>(() => {
		const visible = initialSorting.filter(({ id }) =>
			visibleColumns.some((column) => column === id),
		);
		return sortMode === "single" ? visible.slice(0, 1) : visible;
	});
	const [expanded, setExpanded] = React.useState(initialExpanded);
	const [rowSelection, setRowSelection] = React.useState(initialSelection);

	const tableColumns = React.useMemo(
		() =>
			columns.filter((column) =>
				visibleColumns.some(
					(id) => "accessorKey" in column && id === column.accessorKey,
				),
			),
		[visibleColumns],
	);

	const table = useTable({
		features,
		columns: tableColumns,
		data,
		enableMultiSort: sortMode !== "single",
		getRowId: (model) => model.id,
		getSubRows: (model) => model.subRows,
		state: { sorting, expanded, rowSelection },
		onSortingChange: (updater) =>
			setSorting((old) => limitSorting(functionalUpdate(updater, old))),
		onExpandedChange: setExpanded,
		onRowSelectionChange: (updater) =>
			setRowSelection((old) =>
				syncParents(data, functionalUpdate(updater, old)),
			),
		autoResetExpanded: false,
		enableSortingRemoval: false,
		sortDescFirst: false,
	});

	const selectedIds = Object.keys(rowSelection);
	const selectedCount =
		countMode === "all"
			? selectedIds.length
			: selectedIds.filter((id) => !table.getRow(id, true).subRows.length)
					.length;

	return (
		<div
			className={styles.frame}
			style={
				{
					"--indent": `var(--stratakit-space-${indent})`,
				} as React.CSSProperties
			}
		>
			<div className={styles.header}>
				<p id={captionId} className={styles.caption}>
					{describeTable(sorting)}
				</p>
				{sortMode === "menu" && (
					<SortMenu
						columns={sortableColumns.filter(({ id }) =>
							visibleColumns.some((visible) => visible === id),
						)}
						sorting={sorting}
						onSortingChange={setSorting}
					/>
				)}
			</div>
			<TableScroller className={styles.scroller} labelledBy={tableLabel}>
				<Table aria-labelledby={tableLabel}>
					<TableHead>
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow key={headerGroup.id}>
								{selectable && (
									<TableCell padding="checkbox">
										<span className={styles.visuallyHidden}>Selection</span>
									</TableCell>
								)}
								{headerGroup.headers.map((header) => (
									<HeaderCell
										key={header.id}
										header={header}
										sorting={sorting}
									/>
								))}
							</TableRow>
						))}
					</TableHead>
					<TableBody>
						{table.getRowModel().rows.map((row) => (
							<DataRow
								key={row.id}
								row={row}
								selectable={selectable}
								rowClick={rowClick}
								fillPartial={fillPartial}
							/>
						))}
					</TableBody>
				</Table>
			</TableScroller>
			{selectable && (
				<p role="status" className={styles.count}>
					{numberFormatter.format(selectedCount)}{" "}
					{selectedCount === 1 ? "row" : "rows"} selected
					{countMode === "leaves" && ", parent rows not counted"}
				</p>
			)}
		</div>
	);
}

interface HeaderCellProps {
	header: Header<Features, Model, unknown>;
	sorting: SortingState;
}

function HeaderCell(props: HeaderCellProps) {
	const { header, sorting } = props;
	const descriptionId = React.useId();

	const sortIndex = sorting.findIndex(({ id }) => id === header.column.id);
	const direction = sortIndex === -1 ? false : directionOf(sorting[sortIndex]);
	const alignEnd = header.column.id === "elements";

	const marker = sortIndex !== -1 && sorting.length > 1 && (
		<span
			aria-hidden
			className={
				alignEnd
					? `${styles.sortIndex} ${styles.sortIndexBefore}`
					: styles.sortIndex
			}
		>
			{sortIndex + 1}
		</span>
	);

	return (
		<TableCell
			className={
				alignEnd
					? `${styles.headerCell} ${styles.numberHeader}`
					: styles.headerCell
			}
			align={alignEnd ? "right" : undefined}
			// `aria-sort` should be on one header at a time, so later sort columns
			// give their direction in the button's description instead.
			sortDirection={sortIndex === 0 && direction}
		>
			{alignEnd && marker}
			<TableSortLabel
				className={alignEnd ? undefined : styles.sortLabelStart}
				active={direction !== false}
				direction={direction || "asc"}
				onClick={header.column.getToggleSortingHandler()}
				aria-describedby={descriptionId}
			>
				<FlexRender header={header} />
			</TableSortLabel>
			{!alignEnd && marker}
			<span hidden id={descriptionId}>
				{sortIndex > 0 &&
					`then sorted ${direction === "desc" ? "descending" : "ascending"}, `}
				change sort
			</span>
		</TableCell>
	);
}

interface DataRowProps {
	row: Row<Features, Model>;
	selectable: boolean;
	rowClick: boolean;
	fillPartial: boolean;
}

function DataRow(props: DataRowProps) {
	const { row, selectable, rowClick, fillPartial } = props;
	const nameId = React.useId();
	const selected = selectable && row.getIsSelected();
	const partlySelected = selectable && !selected && row.getIsSomeSelected();
	const clickable = selectable && rowClick;

	return (
		<TableRow
			selected={selected || (fillPartial && partlySelected)}
			// Hover shading and the hand pointer say the row is clickable.
			hover={clickable}
			// A pointer shortcut only. Keyboard users have the checkbox.
			onClick={(event) => {
				if (!clickable || shouldIgnoreRowClick(event)) return;
				row.toggleSelected();
			}}
		>
			{selectable && (
				<TableCell padding="checkbox">
					<Checkbox
						checked={selected}
						indeterminate={partlySelected}
						onChange={row.getToggleSelectedHandler()}
						slotProps={{ input: { "aria-labelledby": nameId } }}
					/>
				</TableCell>
			)}
			{row.getAllCells().map((cell) => {
				if (cell.column.id === "name") {
					return (
						<TableCell key={cell.id} render={<th />} scope="row">
							<div
								className={styles.name}
								style={{ "--depth": row.depth } as React.CSSProperties}
							>
								<span className={styles.expander}>
									{row.getCanExpand() && (
										<IconButton
											size="small"
											label={`${row.original.name} sub-rows`}
											aria-expanded={row.getIsExpanded()}
											onClick={row.getToggleExpandedHandler()}
										>
											<Icon
												href={
													row.getIsExpanded() ? svgChevronDown : svgChevronRight
												}
											/>
										</IconButton>
									)}
								</span>
								<span className={styles.nameText}>
									<span id={nameId}>
										<FlexRender cell={cell} />
									</span>
									<span className={styles.visuallyHidden}>
										, level {row.depth + 1}
									</span>
								</span>
							</div>
						</TableCell>
					);
				}
				const isNumber = cell.column.id === "elements";
				return (
					<TableCell
						key={cell.id}
						align={isNumber ? "right" : undefined}
						className={isNumber ? styles.number : undefined}
					>
						<FlexRender cell={cell} />
					</TableCell>
				);
			})}
		</TableRow>
	);
}

// ----------------------------------------------------------------------------

/**
 * Makes each parent selected exactly when all its sub-rows are.
 *
 * TanStack Table cascades down to sub-rows, but leaves a parent selected after
 * one of its sub-rows is deselected, and doesn't select it once they all are.
 */
function syncParents(
	rows: Model[],
	selection: RowSelectionState,
): RowSelectionState {
	const next: RowSelectionState = {};
	const visit = (row: Model): boolean => {
		const selected = row.subRows?.length
			? row.subRows.map(visit).every(Boolean)
			: Boolean(selection[row.id]);
		if (selected) next[row.id] = true;
		return selected;
	};
	rows.forEach(visit);
	return next;
}

/** Keeps the first sort column, and lets a third one replace the second. */
function limitSorting(sorting: SortingState): SortingState {
	return sorting.length > 2
		? [sorting[0], sorting[sorting.length - 1]]
		: sorting;
}

function directionOf(sort: SortingState[number]) {
	return sort.desc ? "desc" : "asc";
}

function describeTable(sorting: SortingState) {
	const names = sorting.map(({ id }) => columnLabels[id].toLowerCase());
	return names.length
		? `Models, sorted by ${names.join(", then by ")}`
		: "Models";
}

function shouldIgnoreRowClick(event: React.MouseEvent<HTMLTableRowElement>) {
	const target = event.target as HTMLElement;
	if (target.closest("a, button, input, label, [role=button]")) return true;

	// The click that ends a drag across the row's text shouldn't select the row.
	const selection = window.getSelection();
	return Boolean(
		selection &&
			!selection.isCollapsed &&
			selection.containsNode(event.currentTarget, true),
	);
}
