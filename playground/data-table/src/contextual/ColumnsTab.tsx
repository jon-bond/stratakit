/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Chooses which columns the table shows, in a tab of the filter popover. It
// changes nothing else: a hidden column's filter and sort still apply.
import * as React from "react";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Typography from "@mui/material/Typography";
import { PopoverCloseContext } from "../filters/ApplyScope.tsx";
import { issueColumns } from "../filters/IssueTable.tsx";

import type { IssueColumnId } from "../filters/IssueTable.tsx";

import filterStyles from "../filters/filters.module.css";

interface ColumnsTabProps {
	/** Columns the table leaves out. */
	hiddenColumns: IssueColumnId[];
	/** Sets which columns the table leaves out. */
	onHiddenColumnsChange: (hiddenColumns: IssueColumnId[]) => void;
}

/** A checklist of the table's columns. Each tick applies at once. */
export function ColumnsTab(props: ColumnsTabProps) {
	const { hiddenColumns, onHiddenColumnsChange } = props;

	const toggle = (id: IssueColumnId) =>
		onHiddenColumnsChange(
			hiddenColumns.includes(id)
				? hiddenColumns.filter((hidden) => hidden !== id)
				: [...hiddenColumns, id],
		);

	return (
		<>
			<FormGroup className={filterStyles.columnChoices}>
				{issueColumns.map(({ id, label }) => (
					<FormControlLabel
						key={id}
						label={label}
						// The ID names each row, so it always stays.
						disabled={id === "id"}
						control={
							<Checkbox
								checked={!hiddenColumns.includes(id)}
								onChange={() => toggle(id)}
							/>
						}
					/>
				))}
			</FormGroup>
			<Typography
				variant="body-sm"
				color="textSecondary"
				className={filterStyles.columnsNote}
			>
				Filters and sort still apply to hidden columns.
			</Typography>
		</>
	);
}

interface ShowAllColumnsProps {
	/** Brings every column back. */
	onShowAll: () => void;
}

/** Closes the popover too, because the button goes once nothing is hidden. */
export function ShowAllColumns(props: ShowAllColumnsProps) {
	const { onShowAll } = props;
	const close = React.useContext(PopoverCloseContext);
	return (
		<Button
			variant="text"
			onClick={() => {
				onShowAll();
				close();
			}}
		>
			Show all columns
		</Button>
	);
}
