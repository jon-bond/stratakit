/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Checkbox from "@mui/material/Checkbox";
import Divider from "@mui/material/Divider";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { NotesGrid } from "../Notes.tsx";
import { Option, Options, PageHeader, Question } from "../pages.tsx";
import { ClashResults } from "./ClashResults.tsx";
import {
	clashes,
	clashFields,
	isInSpan,
	matchesClash,
	spans,
} from "./clashes.ts";
import { useCollectionFilters } from "./useCollectionFilters.ts";

import type { ClashResultsProps, Layout } from "./ClashResults.tsx";
import type { Conditions } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const barNotes = {
	shown: [
		{
			title: "Open Filter and tick New, Open and Clearance",
			text: "The table changes with each tick and ends at 3 of 8.",
		},
		{
			title: "Change Status from its column header, then from its chip",
			text: "Both open the same list with the same ticks.",
		},
		{
			title: "Hide the Type column while it is filtered",
			text: "Its chip stays, so the missing rows still have an explanation.",
		},
		{
			title: "Search “Cable” with Status: Resolved",
			text: "Nothing matches, and one button clears both.",
		},
		{
			title: "Change the model view to South span",
			text: "The filters stay, and the message says the span is empty.",
		},
	],
	undecided: [
		{
			title: "Should ⌘F or Ctrl+F go to this search?",
			text: "Now: yes, and pressing it again opens the browser's own Find. Some people will expect the browser's Find first time.",
		},
		{
			title: "Should the column headers stay when nothing matches?",
			text: "Now: yes. Otherwise unticking a value in a header's list could remove the header while its list is open.",
		},
		{
			title: "What does a chip say while its last value is unticked?",
			text: "Now: “Status: Any”, until its list closes. Then the chip goes.",
		},
		{
			title: "How do filters work with sub-rows?",
			text: "Not drawn yet. If a sub-row matches and its parent doesn't, it isn't decided what shows or what is counted.",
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
				Narrow eight clashes from the bar, a column header or a chip. All three
				change the same filters. Fictional data.
			</PageHeader>
			<Prototype />
			<NotesGrid
				shownTitle="Things to try"
				shown={barNotes.shown}
				undecided={barNotes.undecided}
			/>
		</>
	);
}

const twoFilters: Conditions = { status: ["Open"], type: ["Clearance"] };
const oneFilter: Conditions = { type: ["Clearance"] };

export function LayoutsPage() {
	return (
		<>
			<PageHeader title="Cards and list">
				Search or filter, then change the layout at the end of the bar. The same
				clashes stay, because the filters belong to the clashes and not to the
				table.
			</PageHeader>
			<Prototype withLayouts />

			<Question
				title="Icons or words on the layout switch?"
				text="This goes with the next question: words fit better on the line above."
			>
				<Options stacked>
					<Option
						title="A. Icons"
						text="Half as wide. But each name shows only on hover or focus, so touch users don't see it."
						current
					>
						{() => <Example layout="cards" conditions={oneFilter} />}
					</Option>
					<Option
						title="B. Icons and words"
						text="Says what each button does without hovering, and the icons match option A. But it's the widest, so it needs its own line on a phone."
					>
						{() => (
							<Example
								layout="cards"
								conditions={oneFilter}
								switchLabels="both"
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question title="Where does the layout switch sit?">
				<Options stacked>
					<Option
						title="A. At the end of the bar"
						text="One line, so results start higher. But it changes how clashes look, beside tools that change which ones you see."
						current
					>
						{() => <Example layout="cards" conditions={oneFilter} />}
					</Option>
					<Option
						title="B. On the line above"
						text="Keeps the two jobs apart and leaves room for words. But every result starts lower."
					>
						{() => (
							<Example
								layout="cards"
								conditions={oneFilter}
								switchLabels="both"
								switchPlacement="title"
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="Do cards and the list show field names?"
				text="Change the layout to compare them in the list too."
			>
				<Options>
					<Option
						title="A. Name and value"
						text="Says what each value is, in the same words as its chip. But the names repeat."
						current
					>
						{() => <Example layout="cards" conditions={twoFilters} />}
					</Option>
					<Option
						title="B. Value as a tag"
						text="Less to read, and each value stands apart. But nothing says which field “Open” belongs to."
					>
						{() => (
							<Example
								layout="cards"
								conditions={twoFilters}
								fieldNames={false}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question title="Do cards say which fields are filtered?">
				<Options>
					<Option
						title="A. In the bar only"
						text="The chips already say it, right above. But they can scroll out of view."
						current
					>
						{() => <Example layout="cards" conditions={twoFilters} />}
					</Option>
					<Option
						title="B. On every card too"
						text="Matches the table header. But it repeats on every card."
					>
						{() => (
							<Example layout="cards" conditions={twoFilters} markFiltered />
						)}
					</Option>
				</Options>
			</Question>
		</>
	);
}

// ----------------------------------------------------------------------------

export function useClashFilters(conditions?: Conditions) {
	return useCollectionFilters({
		records: clashes,
		fields: clashFields,
		matchesSearch: matchesClash,
		isInScope: isInSpan,
		initialScope: spans[0],
		initialConditions: conditions,
	});
}

/** The clashes inside an app, with controls for what the app can't show by itself. */
function Prototype(props: { withLayouts?: boolean }) {
	const { withLayouts = false } = props;

	const filters = useClashFilters();
	const [layout, setLayout] = React.useState<Layout>(
		withLayouts ? "cards" : "table",
	);
	const [hideType, setHideType] = React.useState(false);
	const [failed, setFailed] = React.useState(false);

	const demoId = React.useId();
	const scopeId = React.useId();

	return (
		<section aria-label="Prototype" className={appStyles.question}>
			{/* Not a fieldset, because a legend can't sit in a row with the controls. */}
			<div role="group" aria-labelledby={demoId} className={styles.demo}>
				<Typography id={demoId}>
					<strong>Demo controls</strong> (not part of the design)
				</Typography>
				<FormControl>
					<InputLabel id={scopeId}>Model view</InputLabel>
					<Select
						labelId={scopeId}
						value={filters.scope}
						onChange={(event) => filters.setScope(String(event.target.value))}
					>
						{spans.map((span) => (
							<MenuItem key={span} value={span}>
								{span}
							</MenuItem>
						))}
					</Select>
				</FormControl>
				<FormControlLabel
					label="Hide the Type column"
					control={
						<Checkbox
							checked={hideType}
							onChange={(event) => setHideType(event.target.checked)}
						/>
					}
				/>
				<FormControlLabel
					label="Loading failed"
					control={
						<Checkbox
							checked={failed}
							onChange={(event) => setFailed(event.target.checked)}
						/>
					}
				/>
			</div>

			<div className={styles.shell}>
				<div className={styles.shellHeader}>
					<Typography className={appStyles.heading}>Clash review</Typography>
					<Divider
						orientation="vertical"
						role="presentation"
						className={styles.shellDivider}
					/>
					<Typography color="textSecondary">River bridge</Typography>
				</div>
				<div className={styles.shellBody}>
					<ClashResults
						filters={filters}
						layout={layout}
						onLayoutChange={withLayouts ? setLayout : undefined}
						shortcut
						hideType={hideType}
						failed={failed}
						onRetry={() => setFailed(false)}
					/>
				</div>
			</div>
		</section>
	);
}

interface ExampleProps
	extends Omit<ClashResultsProps, "filters" | "onLayoutChange"> {
	conditions: Conditions;
}

/** One option, with filters and a layout of its own. */
function Example(props: ExampleProps) {
	const { conditions, layout: initialLayout, ...rest } = props;
	const filters = useClashFilters(conditions);
	const [layout, setLayout] = React.useState(initialLayout);
	return (
		<div className={appStyles.frame}>
			<ClashResults
				{...rest}
				filters={filters}
				layout={layout}
				onLayoutChange={setLayout}
				headingLevel={4}
			/>
		</div>
	);
}
