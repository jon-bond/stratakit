/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Badge from "@mui/material/Badge";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { svgArrowDown } from "@stratakit/icons/arrow-down";
import { svgArrowUp } from "@stratakit/icons/arrow-up";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgFilter } from "@stratakit/icons/filter";
import { svgLocation } from "@stratakit/icons/location";
import { svgVisibilityHide } from "@stratakit/icons/visibility-hide";
import { Icon } from "@stratakit/mui";
import { getIssuePlace } from "../contextual/project.ts";
import { formatDate, getAccount } from "../filters/issues.ts";
import { column, columns, defaultOrder } from "./model.ts";

import type { Issue } from "../filters/issues.ts";
import type { Column, Filters, Order } from "./model.ts";

import styles from "./tracker.module.css";

interface GridProps {
	filters: Filters;
	maximum: number;
	order: Order[];
	onOrder: (next: Order[]) => void;
	hidden: Column[];
	onHide: (id: Column) => void;
	onFilter: (id: string) => void;
}

/** Sorting and hiding columns only change the presentation of the current matches. */
export function Grid(props: GridProps) {
	const { filters, maximum, order, onOrder, hidden, onHide, onFilter } = props;
	const [menu, setMenu] = React.useState<{
		id: Column;
		anchor: HTMLElement;
	} | null>(null);
	const visible = columns.filter(({ id }) => !hidden.includes(id));
	const sort = (id: Column, secondary: boolean) => {
		const current = order.find((item) => item.id === id);
		const next = current ? { id, desc: !current.desc } : defaultOrder(id);
		onOrder(secondary && order[0].id !== id ? [order[0], next] : [next]);
	};

	return (
		<>
			<TableContainer
				className={styles.grid}
				tabIndex={0}
				role="region"
				aria-label="Issue results"
			>
				<Table aria-label="Issues">
					<colgroup>
						{visible.map(({ id }) => (
							<col key={id} data-column={id} />
						))}
					</colgroup>
					<TableHead>
						<TableRow>
							{visible.map(({ id, label }) => {
								const sorted = order.find((item) => item.id === id);
								const primary = order[0].id === id;
								const filtered = Boolean(filters.conditions[id]);
								return (
									<TableCell
										key={id}
										scope="col"
										sortDirection={
											primary ? (order[0].desc ? "desc" : "asc") : false
										}
									>
										<div className={styles.column}>
											<button
												type="button"
												className={styles.sortLabel}
												aria-pressed={!!sorted}
												onClick={(event) => sort(id, event.shiftKey)}
											>
												{label}
												{sorted && (
													<Icon
														className={styles.accent}
														href={sorted.desc ? svgArrowDown : svgArrowUp}
													/>
												)}
											</button>
											{id !== "id" && (
												<button
													type="button"
													aria-label={`${label} column actions`}
													aria-haspopup="menu"
													aria-expanded={menu?.id === id}
													className={styles.columnMenu}
													data-subtle={
														!filtered && (sorted || id === "title")
															? true
															: undefined
													}
													onClick={(event) =>
														setMenu({ id, anchor: event.currentTarget })
													}
												>
													<Icon
														className={filtered ? styles.accent : undefined}
														href={filtered ? svgFilter : svgChevronDown}
													/>
												</button>
											)}
										</div>
									</TableCell>
								);
							})}
						</TableRow>
					</TableHead>
					<TableBody>
						{filters.matches.map((issue) => (
							<TableRow hover key={issue.id}>
								{visible.map(({ id }) =>
									id === "id" ? (
										<TableCell
											key={id}
											render={<th />}
											scope="row"
											className={styles.id}
										>
											{issue.id}
										</TableCell>
									) : (
										<TableCell key={id}>
											<Value issue={issue} field={id} maximum={maximum} />
										</TableCell>
									),
								)}
							</TableRow>
						))}
					</TableBody>
				</Table>
			</TableContainer>
			<Menu open={!!menu} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
				{menu && filters.fields.some((field) => field.id === menu.id) && (
					<MenuItem
						onClick={() => {
							setMenu(null);
							onFilter(menu.id);
						}}
					>
						<Icon href={svgFilter} />
						Edit filter
					</MenuItem>
				)}
				{menu && (
					<MenuItem
						aria-label={`Hide column ${column(menu.id).label}`}
						onClick={() => {
							onHide(menu.id);
							setMenu(null);
						}}
					>
						<Icon href={svgVisibilityHide} />
						Hide column
					</MenuItem>
				)}
			</Menu>
		</>
	);
}

const statusColors = {
	Open: "info",
	"In review": "warning",
	Closed: "success",
	Rejected: "error",
} as const satisfies Record<
	Issue["status"],
	React.ComponentProps<typeof Badge>["color"]
>;

interface ValueProps {
	issue: Issue;
	field: Column;
	maximum: number;
}

function Value(props: ValueProps) {
	const { issue, field, maximum } = props;
	switch (field) {
		case "title":
			return (
				<>
					{issue.title}
					<small className={styles.location}>
						<Icon href={svgLocation} />
						{getIssuePlace(issue).replace(" / ", " · ")}
					</small>
				</>
			);
		case "assignee": {
			const account = getAccount(issue.assignee);
			if (!account) return issue.assignee;
			return (
				<span className={styles.person}>
					<Avatar aria-hidden className={styles.avatar}>
						{account.name
							.split(" ")
							.map((part) => part[0])
							.join("")}
					</Avatar>
					<span>
						{account.name}
						<small>{account.login}</small>
					</span>
				</span>
			);
		}
		case "status":
			return (
				<Badge
					variant="inline"
					type="outlined"
					size="small"
					color={statusColors[issue.status]}
					badgeContent={issue.status}
					slotProps={{ badge: { className: styles.status } }}
				/>
			);
		case "opened":
			return <span className={styles.muted}>{formatDate(issue.opened)}</span>;
		case "usersAffected":
			return (
				<span className={styles.impact}>
					<span aria-hidden>
						<span
							style={{
								inlineSize: `${(100 * issue.usersAffected) / maximum}%`,
							}}
						/>
					</span>
					{issue.usersAffected}
				</span>
			);
		default:
			return issue[field];
	}
}
