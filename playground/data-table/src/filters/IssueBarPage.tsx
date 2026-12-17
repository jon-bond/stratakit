/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Checkbox from "@mui/material/Checkbox";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import { NotesGrid } from "../Notes.tsx";
import { PageHeader } from "../pages.tsx";
import { IssueResults, useIssueFilters } from "./IssueResults.tsx";

import type { IssueColumnId } from "./IssueTable.tsx";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const barNotes = {
	shown: [
		{
			title: "Find Jane Doe's open issues",
			text: "Open Filter, tick Open, then search Assigned to for “jane”. The table narrows at each step, in either order.",
		},
		{
			title: "Tell the two Jane Does apart",
			text: "Both have the same name. Their logins, jane.doe and jdoe, show in the list, in the chip and in the table.",
		},
		{
			title: "Pick an assignee with the keyboard",
			text: "Type in the box, move with the arrow keys, press Enter. The box stays open for a second account.",
		},
		{
			title: "Search the issues, then the accounts",
			text: "The account search only looks for people. It never changes the issue search in the bar.",
		},
		{
			title: "Combine Open date and High priority with the rest",
			text: "Try Last 30 days, a custom range, and High priority: Yes. Each field has its own chip.",
		},
		{
			title: "Hide the Assigned to column while it is filtered",
			text: "Its chip stays, so the missing rows still have an explanation.",
		},
		{
			title: "Filter until nothing matches",
			text: "The headers stay, and one button clears the filters.",
		},
	],
	undecided: [
		{
			title: "Should the account list limit what it shows?",
			text: "Now: it shows every match, which can be hundreds for a short search.",
		},
		{
			title: "Should ⌘F or Ctrl+F go to this search?",
			text: "Now: yes, and pressing it again opens the browser's own Find.",
		},
		{
			title: "Who runs the screen reader test?",
			text: "Not done yet. It needs a person.",
		},
	],
};

export function FilterBarPage() {
	return (
		<>
			<PageHeader title="Filter bar">
				Find the open issues assigned to Jane Doe, from the bar, a column header
				or a chip. All three change the same filters. Fictional data.
			</PageHeader>
			<IssueBarPrototype />
			<NotesGrid
				shownTitle="Things to try"
				shown={barNotes.shown}
				undecided={barNotes.undecided}
			/>
		</>
	);
}

/** The issues inside an app, with a control for what the app can't show by itself. */
function IssueBarPrototype() {
	const filters = useIssueFilters();
	const [hideAssignee, setHideAssignee] = React.useState(false);
	const demoId = React.useId();
	// A new array on every render would rebuild the columns.
	const hiddenColumns = React.useMemo<IssueColumnId[]>(
		() => (hideAssignee ? ["assignee"] : []),
		[hideAssignee],
	);

	return (
		<section aria-label="Prototype" className={appStyles.question}>
			{/* Not a fieldset, because a legend can't sit in a row with the controls. */}
			<div role="group" aria-labelledby={demoId} className={styles.demo}>
				<Typography id={demoId}>
					<strong>Demo controls</strong> (not part of the design)
				</Typography>
				<FormControlLabel
					label="Hide the Assigned to column"
					control={
						<Checkbox
							checked={hideAssignee}
							onChange={(event) => setHideAssignee(event.target.checked)}
						/>
					}
				/>
			</div>

			<div className={styles.shell}>
				<div className={styles.shellHeader}>
					<Typography className={appStyles.heading}>Issue tracker</Typography>
					<Divider
						orientation="vertical"
						role="presentation"
						className={styles.shellDivider}
					/>
					<Typography color="textSecondary">Riverside project</Typography>
				</div>
				<div className={styles.shellBody}>
					<IssueResults
						filters={filters}
						hiddenColumns={hiddenColumns}
						shortcut
					/>
				</div>
			</div>
		</section>
	);
}
