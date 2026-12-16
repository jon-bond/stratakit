/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import Typography from "@mui/material/Typography";

import styles from "./App.module.css";

const shown = [
	{
		title: "Sub-rows",
		text: "Three levels, indented 16px each. The arrow opens and closes a row.",
	},
	{
		title: "Selection",
		text: "Selecting a parent selects its sub-rows. A partly selected parent shows a mixed checkbox and no fill.",
	},
	{
		title: "Row click",
		text: "Clicking a row adds or removes it. Other rows stay selected.",
	},
	{
		title: "Count",
		text: "Counts every selected row, including those inside closed parents.",
	},
	{
		title: "Sorting",
		text: "One or two columns, from the Sort button or the headers (Shift+click for the second). Sub-rows sort inside their parent.",
	},
];

const undecided = [
	{
		title: "Does a parent count once all its sub-rows are ticked one by one?",
		text: "Now: yes. Ticking both sub-rows of Columns gives 3 rows selected, not 2.",
	},
	{
		title: "What does Shift+click on a third column do?",
		text: "Now: it replaces the second sort column, because the Sort menu has two levels.",
	},
	{
		title: "Is the arrow button right?",
		text: "Now: a small icon button between the checkbox and the name. The design marks it as a draft.",
	},
	{
		title: "What should screen readers hear?",
		text: "Now: the row level is read as “level 2”, the arrow as “Columns sub-rows”, and the two Order fields as “Order for sort by” and “Order for then by”. All draft wording.",
	},
	{
		title: "Who runs the screen reader test?",
		text: "Not done yet. It needs a person.",
	},
	{
		title: "Which real iTwin tables should this match?",
		text: "The data here is made up. Two or three real tables would confirm the columns, depth and row counts.",
	},
];

export function Notes() {
	return (
		<NotesGrid
			shownTitle="What this shows"
			shown={shown}
			undecided={undecided}
		/>
	);
}

interface NotesGridProps {
	shownTitle: string;
	shown: NoteProps[];
	undecided: NoteProps[];
}

export function NotesGrid(props: NotesGridProps) {
	const { shownTitle, shown, undecided } = props;
	return (
		<div className={styles.notes}>
			<section className={styles.note}>
				<Typography
					variant="headline-sm"
					render={<h2 />}
					className={styles.heading}
				>
					{shownTitle}
				</Typography>
				<ul className={styles.noteList}>
					{shown.map((note) => (
						<Note key={note.title} {...note} />
					))}
				</ul>
			</section>
			<section className={`${styles.note} ${styles.noteOpen}`}>
				<Typography
					variant="headline-sm"
					render={<h2 />}
					className={styles.heading}
				>
					What needs deciding
				</Typography>
				<ol className={styles.noteList}>
					{undecided.map((note) => (
						<Note key={note.title} {...note} />
					))}
				</ol>
			</section>
		</div>
	);
}

interface NoteProps {
	title: string;
	text: string;
}

function Note(props: NoteProps) {
	const { title, text } = props;
	return (
		<li>
			<strong>{title}</strong>
			<div className={styles.noteText}>{text}</div>
		</li>
	);
}
