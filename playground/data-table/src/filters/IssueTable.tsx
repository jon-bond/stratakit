/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import {
	createColumnHelper,
	FlexRender,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import { IssueFieldControl } from "./IssueFieldControls.tsx";
import { describeAccount, formatDate, getAccount } from "./issues.ts";
import { FieldHeader } from "./layouts.tsx";

import type { Issue } from "./issues.ts";
import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

/** Column IDs. The four that are filters share their field's ID. */
export type IssueColumnId =
	| "id"
	| "title"
	| "status"
	| "assignee"
	| "opened"
	| "usersAffected"
	| "highPriority";

const columnLabels: Record<IssueColumnId, string> = {
	id: "ID",
	title: "Title",
	status: "Status",
	assignee: "Assigned to",
	opened: "Open date",
	usersAffected: "Users affected",
	highPriority: "High priority",
};

/** Every column in the table's order, for a control that shows and hides them. */
export const issueColumns = Object.entries(columnLabels).map(([id, label]) => ({
	id: id as IssueColumnId,
	label,
}));

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, Issue>();
const columns = columnHelper.columns([
	columnHelper.accessor("id", { header: columnLabels.id }),
	columnHelper.accessor("title", { header: columnLabels.title }),
	columnHelper.accessor("status", { header: columnLabels.status }),
	columnHelper.accessor("assignee", {
		header: columnLabels.assignee,
		cell: (info) => <AssigneeCell id={info.getValue()} />,
	}),
	columnHelper.accessor("opened", {
		header: columnLabels.opened,
		cell: (info) => formatDate(info.getValue()),
	}),
	columnHelper.accessor("usersAffected", {
		header: columnLabels.usersAffected,
	}),
	columnHelper.accessor("highPriority", {
		header: columnLabels.highPriority,
		cell: (info) => (info.getValue() ? "Yes" : "No"),
	}),
]);

/** The name and the login, which tells duplicate names apart. */
function AssigneeCell(props: { id: string }) {
	const account = getAccount(props.id);
	if (!account) return props.id;
	return (
		<span className={styles.account} title={describeAccount(account)}>
			<span>{account.name}</span>
			<Typography variant="body-sm" color="textSecondary" render={<span />}>
				{account.login}
			</Typography>
		</span>
	);
}

interface IssueTableProps {
	filters: CollectionFilters<Issue>;
	labelledBy: string;
	countText: string;
	/** Hiding a column doesn't remove its filter. */
	hiddenColumns?: IssueColumnId[];
	/** Whether headers have filter buttons. Default true. */
	columnFilters?: boolean;
	/** Draws a field's control in its header's filter. */
	renderField?: (field: FilterField<Issue>) => React.ReactNode;
	/**
	 * Past this many rows, the table stops growing and scrolls inside, with
	 * its header in sight. Leave out to let the table grow with its rows.
	 */
	maxRows?: number;
	/**
	 * Whether the header sticks to the top of the window while the page
	 * scrolls. Only while the table fits its width: a table that scrolls
	 * sideways is its own scroll box, so its header can't stick to the window.
	 */
	headerSticksToWindow?: boolean;
}

export function IssueTable(props: IssueTableProps) {
	const {
		filters,
		labelledBy,
		countText,
		hiddenColumns = [],
		columnFilters = true,
		renderField = (f) => <IssueFieldControl field={f} filters={filters} />,
		maxRows,
		headerSticksToWindow = false,
	} = props;

	const containerRef = React.useRef<HTMLDivElement>(null);
	const scrolls = maxRows !== undefined && filters.matches.length > maxRows;
	const maxHeight = useRowsHeight({
		containerRef,
		rows: scrolls ? maxRows : 0,
	});
	const fitsWidth = useFitsWidth({
		containerRef,
		enabled: headerSticksToWindow,
	});
	const sticksToWindow = headerSticksToWindow && fitsWidth;
	const headerCellClass =
		scrolls || sticksToWindow
			? `${appStyles.headerCell} ${styles.stickyCell}`
			: appStyles.headerCell;

	const visibleColumns = React.useMemo(
		() =>
			columns.filter(
				(column) =>
					!("accessorKey" in column) ||
					!hiddenColumns.includes(column.accessorKey as IssueColumnId),
			),
		[hiddenColumns],
	);

	// The table gets only the rows that match, and knows nothing about filters.
	const table = useTable({
		features,
		columns: visibleColumns,
		data: filters.matches,
		getRowId: (issue) => issue.id,
	});

	return (
		<TableContainer
			ref={containerRef}
			className={
				scrolls
					? styles.scrolls
					: sticksToWindow
						? styles.noScrollBox
						: undefined
			}
			// A max, never a fixed height, and never taller than most of the
			// window: a box taller than the window means two scroll bars fighting.
			style={
				maxHeight
					? { maxBlockSize: `min(${maxHeight}px, ${maxWindowShare})` }
					: undefined
			}
			// A box that scrolls must be reachable, and named, from the keyboard.
			{...(scrolls && {
				// Not a region: several on a page would be landmarks with one name.
				role: "group",
				"aria-labelledby": labelledBy,
				tabIndex: 0,
			})}
		>
			<Table aria-labelledby={labelledBy}>
				<TableHead>
					{table.getHeaderGroups().map((group) => (
						<TableRow key={group.id}>
							{group.headers.map((header) => {
								const field = filters.fields.find(
									({ id }) => id === header.column.id,
								);
								return (
									<TableCell key={header.id} className={headerCellClass}>
										{field && columnFilters ? (
											<FieldHeader
												field={field}
												filters={filters}
												countText={countText}
												renderField={renderField}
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
		</TableContainer>
	);
}

/** Whether the table fits its container's width, so needs no sideways scroll. */
function useFitsWidth(opts: {
	containerRef: React.RefObject<HTMLDivElement | null>;
	enabled: boolean;
}) {
	const { containerRef, enabled } = opts;
	const [fits, setFits] = React.useState(false);
	React.useLayoutEffect(() => {
		const container = containerRef.current;
		const table = container?.querySelector("table");
		if (!enabled || !container || !table) return;
		const measure = () => setFits(table.offsetWidth <= container.clientWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(container);
		observer.observe(table);
		return () => observer.disconnect();
	}, [containerRef, enabled]);
	return fits;
}

/** A scrolling table leaves the rest of the window for the bar above it. */
const maxWindowShare = "80dvh";

/**
 * The height of the header and the first `rows` rows, in pixels. Measured,
 * because a long title wraps and makes its row taller. Undefined for 0 rows.
 */
function useRowsHeight(opts: {
	containerRef: React.RefObject<HTMLDivElement | null>;
	rows: number;
}) {
	const { containerRef, rows } = opts;
	const [height, setHeight] = React.useState<number>();
	React.useLayoutEffect(() => {
		const table = containerRef.current?.querySelector("table");
		if (!rows || !table) {
			setHeight(undefined);
			return;
		}
		const measure = () => {
			const last = table.querySelectorAll("tbody tr")[rows - 1];
			if (!last) return;
			setHeight(
				last.getBoundingClientRect().bottom - table.getBoundingClientRect().top,
			);
		};
		measure();
		// Wrapping, hidden columns and new matches all change the rows' height.
		const observer = new ResizeObserver(measure);
		observer.observe(table);
		return () => observer.disconnect();
	}, [containerRef, rows]);
	return height;
}
