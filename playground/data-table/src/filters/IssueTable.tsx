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

const features = tableFeatures({});
const columnHelper = createColumnHelper<typeof features, Issue>();
const columns = columnHelper.columns([
	columnHelper.accessor("id", { header: "ID" }),
	columnHelper.accessor("title", { header: "Title" }),
	columnHelper.accessor("status", { header: "Status" }),
	columnHelper.accessor("assignee", {
		header: "Assigned to",
		cell: (info) => <AssigneeCell id={info.getValue()} />,
	}),
	columnHelper.accessor("opened", {
		header: "Open date",
		cell: (info) => formatDate(info.getValue()),
	}),
	columnHelper.accessor("usersAffected", { header: "Users affected" }),
	columnHelper.accessor("highPriority", {
		header: "High priority",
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
}

export function IssueTable(props: IssueTableProps) {
	const {
		filters,
		labelledBy,
		countText,
		hiddenColumns = [],
		columnFilters = true,
		renderField = (f) => <IssueFieldControl field={f} filters={filters} />,
	} = props;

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
		<TableContainer>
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
