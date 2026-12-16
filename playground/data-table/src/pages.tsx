/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import SelectExample from "./before/Table.select.tsx";
import SortExample from "./before/Table.sort.tsx";
import { DataTable } from "./DataTable.tsx";
import { deepModels } from "./data.ts";
import { Notes } from "./Notes.tsx";

import type { DataTableProps } from "./DataTable.tsx";

import styles from "./App.module.css";

const threeColumns: DataTableProps["visibleColumns"] = [
	"name",
	"status",
	"elements",
];
const twoColumns: DataTableProps["visibleColumns"] = ["name", "elements"];
const allOpen = true;
const onlyStructuralOpen = { structural: true };
const nothingSelected = {};
const sortedByName: DataTableProps["initialSorting"] = [
	{ id: "name", desc: false },
];

export function StartPage() {
	return (
		<>
			<PageHeader title="Data table: before and after">
				Today, StrataKit's Table has one example per feature and no nested rows.
				The proposal is one table with sub-rows, selection and sorting together.
				Use the bar at the bottom to try the options behind it.
			</PageHeader>

			<Question title="Before: one feature per example">
				<Options>
					<Option
						title="Row selection"
						text="Selection only. No sorting, and the count is hidden text."
					>
						{() => (
							<div className={styles.frame}>
								<SelectExample />
							</div>
						)}
					</Option>
					<Option
						title="Sorting"
						text="One sort column at a time. No selection."
					>
						{() => (
							<div className={styles.frame}>
								<SortExample />
							</div>
						)}
					</Option>
				</Options>
			</Question>

			<Question title="After: everything in one table">
				<DataTable />
			</Question>
		</>
	);
}

export function SortingPage() {
	return (
		<>
			<PageHeader title="Sorting">
				In each table, try to sort by status, then by name.
			</PageHeader>
			<Question title="How do people sort by a second column?">
				<Options>
					<Option
						title="A. Shift+click only"
						text="Nothing on screen says it exists, and touch can't do it. Least to build."
					>
						{(id) => <SortingTable labelledBy={id} sortMode="shift" />}
					</Option>
					<Option
						title="B. Sort menu, plus Shift+click"
						text="A visible button that works without a mouse. Most to build."
						current
					>
						{(id) => <SortingTable labelledBy={id} sortMode="menu" />}
					</Option>
					<Option
						title="C. One column only"
						text="What Table does today. Nothing to learn, but no second column."
					>
						{(id) => <SortingTable labelledBy={id} sortMode="single" />}
					</Option>
				</Options>
			</Question>
		</>
	);
}

function SortingTable(props: DataTableProps) {
	return (
		<DataTable
			visibleColumns={threeColumns}
			initialExpanded={onlyStructuralOpen}
			// Opens sorted by name only, so the task on this page is still to do.
			initialSorting={sortedByName}
			selectable={false}
			{...props}
		/>
	);
}

export function SelectionPage() {
	return (
		<>
			<PageHeader title="Selection">
				Three separate questions. Each pair of tables differs in one way only.
			</PageHeader>

			<Question
				title="What does clicking a row do?"
				text="Click the word Approved in the Columns row."
			>
				<Options>
					<Option
						title="A. The whole row selects"
						text="Big target, and what Table's selection example does today. Easier to select by accident."
						current
					>
						{(id) => (
							<SelectionTable
								labelledBy={id}
								initialSelection={nothingSelected}
							/>
						)}
					</Option>
					<Option
						title="B. Only the checkbox selects"
						text="No accidental selection, but a smaller target."
					>
						{(id) => (
							<SelectionTable
								labelledBy={id}
								initialSelection={nothingSelected}
								rowClick={false}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="What does the count include?"
				text="Close the Columns row and compare the text under each table."
			>
				<Options>
					<Option
						title="A. Every selected row"
						text="Matches the green rows while they are open. Closed, it says 3 with one green row showing."
						current
					>
						{(id) => <SelectionTable labelledBy={id} />}
					</Option>
					<Option
						title="B. Only rows with no sub-rows"
						text="Counts items, not groups. Three rows are green but it says 2, so it needs longer wording."
					>
						{(id) => <SelectionTable labelledBy={id} countMode="leaves" />}
					</Option>
				</Options>
			</Question>

			<Question
				title="Does a partly selected parent get the green fill?"
				text="Look at the Structural model row."
			>
				<Options>
					<Option
						title="A. No fill, mixed checkbox only"
						text="Green always means the row itself is selected."
						current
					>
						{(id) => <SelectionTable labelledBy={id} />}
					</Option>
					<Option
						title="B. Same fill as a selected row"
						text="The whole branch stands out, but the parent looks fully selected."
					>
						{(id) => <SelectionTable labelledBy={id} fillPartial />}
					</Option>
				</Options>
			</Question>
		</>
	);
}

function SelectionTable(props: DataTableProps) {
	return (
		<DataTable visibleColumns={threeColumns} sortMode="shift" {...props} />
	);
}

export function IndentPage() {
	const options = [
		{
			title: "A. 6px",
			text: "What Tree uses. Saves the most width, but levels are hard to tell apart.",
			indent: "150",
		},
		{
			title: "B. 16px",
			text: "Levels read clearly. A child's arrow sits under the start of its parent's name.",
			indent: "400",
			current: true,
		},
		{
			title: "C. 28px",
			text: "The clearest steps, but it costs the most width.",
			indent: "700",
		},
	] as const;

	return (
		<>
			<PageHeader title="Indent">
				Only the indent changes between these tables.
			</PageHeader>
			<Question title="How far should each level step in?">
				<Options>
					{options.map(({ indent, ...option }) => (
						<Option key={indent} {...option}>
							{(id) => <IndentTable labelledBy={id} indent={indent} />}
						</Option>
					))}
				</Options>
			</Question>
			<Question title="The same choice, six levels deep">
				<Options>
					{options.map(({ indent, title }) => (
						<Option key={indent} title={title}>
							{(id) => (
								<IndentTable
									labelledBy={id}
									indent={indent}
									data={deepModels}
									initialExpanded={allOpen}
									initialSelection={nothingSelected}
								/>
							)}
						</Option>
					))}
				</Options>
			</Question>
		</>
	);
}

function IndentTable(props: DataTableProps) {
	return <DataTable visibleColumns={twoColumns} sortMode="single" {...props} />;
}

export function FullTablePage() {
	return (
		<>
			<PageHeader title="Full table">
				All the current choices together.
			</PageHeader>
			<DataTable />
			<Notes />
		</>
	);
}

// ----------------------------------------------------------------------------

interface PageHeaderProps {
	title: string;
	children: React.ReactNode;
}

export function PageHeader(props: PageHeaderProps) {
	const { title, children } = props;
	return (
		<header className={styles.pageHeader}>
			<Typography
				variant="display-sm"
				render={<h1 />}
				className={styles.heading}
			>
				{title}
			</Typography>
			<Typography className={styles.prose}>{children}</Typography>
		</header>
	);
}

interface QuestionProps {
	title: string;
	text?: string;
	children: React.ReactNode;
}

export function Question(props: QuestionProps) {
	const { title, text, children } = props;
	return (
		<section className={styles.question}>
			<div className={styles.questionHeader}>
				<Typography
					variant="headline-lg"
					render={<h2 />}
					className={styles.heading}
				>
					{title}
				</Typography>
				{text && <Typography className={styles.prose}>{text}</Typography>}
			</div>
			{children}
		</section>
	);
}

interface OptionsProps {
	/** One option per line, for options that need the full width. */
	stacked?: boolean;
	children: React.ReactNode;
}

export function Options(props: OptionsProps) {
	const { stacked, children } = props;
	return (
		<div
			className={
				stacked ? `${styles.options} ${styles.optionsStacked}` : styles.options
			}
		>
			{children}
		</div>
	);
}

interface OptionProps {
	title: string;
	text?: string;
	/** Marks the option that the full table uses now. */
	current?: boolean;
	/** Receives the heading's ID, to name the table inside. */
	children: (headingId: string) => React.ReactNode;
}

export function Option(props: OptionProps) {
	const { title, text, current, children } = props;
	const headingId = React.useId();
	return (
		<div
			className={
				text ? styles.option : `${styles.option} ${styles.optionNoText}`
			}
		>
			<div className={styles.optionTitle}>
				<Typography
					variant="subtitle-lg"
					render={<h3 />}
					id={headingId}
					className={styles.heading}
				>
					{title}
				</Typography>
				{current && <Chip label="Current choice" size="small" />}
			</div>
			{text && <Typography color="textSecondary">{text}</Typography>}
			{children(headingId)}
		</div>
	);
}
