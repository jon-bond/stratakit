/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Checkbox from "@mui/material/Checkbox";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import { Option, Options, PageHeader, Question } from "../pages.tsx";
import { IssueResults, useIssueFilters } from "./IssueResults.tsx";
import { accounts } from "./issues.ts";

import type { IssueColumnId } from "./IssueTable.tsx";
import type { IssueVariants } from "./issueVariants.ts";
import type { Conditions } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const taskColumns: IssueColumnId[] = [
	"opened",
	"usersAffected",
	"highPriority",
];

/** The Jane Doe task, done: every example below starts from it. */
const janeOpen: Conditions = {
	status: ["Open"],
	assignee: [accounts[0].id],
};

// Columns for the examples that need the date or priority column.
const dateColumns: IssueColumnId[] = ["title", "usersAffected", "highPriority"];
const priorityColumns: IssueColumnId[] = ["title", "usersAffected", "opened"];

/** Nothing opened in 2027 yet. */
const nothingMatches: Conditions = { ...janeOpen, opened: ["2027-01-01.."] };

interface HiddenColumnExampleProps {
	labelledBy: string;
	/** Whether hiding the column leaves its filter on. */
	keepFilter?: boolean;
}

/** Hiding the Assigned to column, and what that does to its filter. */
function HiddenColumnExample(props: HiddenColumnExampleProps) {
	const { labelledBy, keepFilter = false } = props;
	const filters = useIssueFilters(janeOpen);
	const [hidden, setHidden] = React.useState(false);
	const hiddenColumns = React.useMemo<IssueColumnId[]>(
		() => [...taskColumns, ...(hidden ? ["assignee" as const] : [])],
		[hidden],
	);
	return (
		<div role="group" aria-labelledby={labelledBy}>
			<FormControlLabel
				label="Hide the Assigned to column"
				control={
					<Checkbox
						checked={hidden}
						onChange={(event) => {
							setHidden(event.target.checked);
							if (event.target.checked && !keepFilter)
								filters.setValues("assignee", []);
						}}
					/>
				}
			/>
			<IssueResults
				filters={filters}
				hiddenColumns={hiddenColumns}
				headingLevel={4}
				searchAtStart
			/>
		</div>
	);
}

interface ExampleProps {
	/** The option's heading, which names the example. */
	labelledBy: string;
	variants?: IssueVariants;
	conditions?: Conditions;
	hiddenColumns?: IssueColumnId[];
}

/** Two examples on a page differ only in `variants`. */
function Example(props: ExampleProps) {
	const {
		labelledBy,
		variants,
		conditions,
		hiddenColumns = taskColumns,
	} = props;
	const filters = useIssueFilters(conditions);
	return (
		<div role="group" aria-labelledby={labelledBy}>
			<IssueResults
				filters={filters}
				variants={variants}
				hiddenColumns={hiddenColumns}
				headingLevel={4}
				searchAtStart
			/>
		</div>
	);
}

export function FilterChoicesPage() {
	return (
		<>
			<PageHeader title="Filter choices">
				Eleven choices, and none is made yet. A is the suggestion each time. The
				Filter bar page uses every A. All but 6 are live. The first four ask for
				the open issues assigned to Jane Doe, and the rest start from them. 6 is
				described only. Fictional data.
			</PageHeader>

			<Question
				title="1. Where can people start filtering?"
				text="Find the open issues assigned to Jane Doe."
			>
				<Options>
					<Option
						title="A. Filter bar and column headers"
						text="Filter where you are looking, in the column. But every header gets a button."
						current
					>
						{(id) => <Example labelledBy={id} />}
					</Option>
					<Option
						title="B. Filter bar only"
						text="One place to learn, and cleaner headers. But you have to leave the column to filter it."
					>
						{(id) => (
							<Example labelledBy={id} variants={{ columnFilters: false }} />
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="2. How do people choose a status?"
				text="Open Filter, then find the open issues assigned to Jane Doe."
			>
				<Options>
					<Option
						title="A. A visible checklist"
						text="All four statuses in sight, one press each. But it takes room."
						current
					>
						{(id) => <Example labelledBy={id} />}
					</Option>
					<Option
						title="B. A dropdown"
						text="Takes one row. But the statuses are hidden until you open it, and each change takes more presses."
					>
						{(id) => (
							<Example labelledBy={id} variants={{ status: "dropdown" }} />
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="3. How do people find an assignee?"
				text="Open Filter, then find the open issues assigned to Jane Doe. There are over 1,000 accounts."
			>
				<Options>
					<Option
						title="A. Searchable autocomplete"
						text="Nothing is listed until you type, so the list is always short. But you can't browse."
						current
					>
						{(id) => <Example labelledBy={id} />}
					</Option>
					<Option
						title="B. A scrollable checklist with search"
						text="Every account is there to browse and tick. But a list of over 1,000 is long to scroll, and a search is still needed."
					>
						{(id) => (
							<Example labelledBy={id} variants={{ assignee: "list" }} />
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="4. When do changes take effect?"
				text="Open Filter, then find the open issues assigned to Jane Doe."
			>
				<Options>
					<Option
						title="A. Immediately"
						text="The count and table follow every tick, so you see what each one does. But the table moves while you are still choosing."
						current
					>
						{(id) => <Example labelledBy={id} />}
					</Option>
					<Option
						title="B. On Apply"
						text="The table holds still until you are ready. But an extra step, and closing without Apply drops what you chose."
					>
						{(id) => <Example labelledBy={id} variants={{ apply: true }} />}
					</Option>
				</Options>
			</Question>

			<Question
				title="5. How are the filters that are on shown?"
				text="Both start with Open and Jane Doe. Also show the issues in review."
			>
				<Options>
					<Option
						title="A. One editable chip for each field"
						text="Few chips, and a press edits the whole field. But dropping one value takes two steps."
						current
					>
						{(id) => <Example labelledBy={id} conditions={janeOpen} />}
					</Option>
					<Option
						title="B. One chip for each chosen value"
						text="Each value goes in one press. But a long selection fills the row with chips."
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={janeOpen}
								variants={{ chipPerValue: true }}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question title="6. How are values combined?">
				<Options>
					<Option
						title="A. Any value in a field, all fields together"
						text="Open or In review, and Jane Doe. One rule to learn, and it matches how people ask. But you can't ask for Open and In review at once."
						current
					>
						{() => null}
					</Option>
					<Option
						title="B. People choose AND or OR"
						text="Any combination can be asked for. But every filter needs a rule to read, and wrong rules give wrong results without a sign. Not built here."
					>
						{() => null}
					</Option>
				</Options>
			</Question>

			<Question
				title="7. How do people choose dates?"
				text="Both start with Open and Jane Doe. Open Filter, then show only what was opened in the last 30 days."
			>
				<Options>
					<Option
						title="A. Presets and a custom range"
						text="Common ranges take one press. But there are more choices to read."
						current
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={janeOpen}
								hiddenColumns={dateColumns}
							/>
						)}
					</Option>
					<Option
						title="B. A custom range only"
						text="One way to learn. But every range means two dates to type or pick."
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={janeOpen}
								variants={{ date: "range" }}
								hiddenColumns={dateColumns}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="8. How do people filter by high priority?"
				text="Both start with Open and Jane Doe. Open Filter, then show only the high priority issues."
			>
				<Options>
					<Option
						title="A. Any, Yes or No"
						text="Can ask for issues that are not high priority too. But three choices for a yes or no."
						current
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={janeOpen}
								hiddenColumns={priorityColumns}
							/>
						)}
					</Option>
					<Option
						title="B. A High priority only checkbox"
						text="One tick. But it can't ask for the rest, and it can't be told apart from not filtering."
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={janeOpen}
								variants={{ priority: "checkbox" }}
								hiddenColumns={priorityColumns}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="9. What happens when nothing matches?"
				text="Both start with Open and Jane Doe, and one more filter that matches nothing."
			>
				<Options>
					<Option
						title="A. Keep the headers and offer Clear filters"
						text="The headers are still a way back, and the filters stay editable. But an empty table is a lot of space for nothing."
						current
					>
						{(id) => <Example labelledBy={id} conditions={nothingMatches} />}
					</Option>
					<Option
						title="B. Replace the table with an empty state"
						text="A clear message. But the headers go, so the way back is the bar or the chips."
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={nothingMatches}
								variants={{ emptyReplacesTable: true }}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="10. What happens when a filtered column is hidden?"
				text="Both start with Open and Jane Doe. Hide the Assigned to column."
			>
				<Options>
					<Option
						title="A. Keep the filter and its chip"
						text="The rows you see still have a reason. But a filter you can't see in the table is easy to forget."
						current
					>
						{(id) => <HiddenColumnExample labelledBy={id} keepFilter />}
					</Option>
					<Option
						title="B. Remove the filter"
						text="Hiding a column never leaves a filter behind. But the rows change under you."
					>
						{(id) => <HiddenColumnExample labelledBy={id} />}
					</Option>
				</Options>
			</Question>

			<Question
				title="11. How tall is the table?"
				text="All three show all 30 issues. Scroll to the last one, then find the open issues assigned to Jane Doe."
			>
				<Options>
					<Option
						title="A. Stop at 10 rows, then scroll inside"
						text="At 10 rows, or 80% of the window if that is less. The bar and the headers stay in sight, and the page stays short. But a second scroll bar, and fewer rows in view at once."
						current
					>
						{(id) => <Example labelledBy={id} />}
					</Option>
					<Option
						title="B. Grow with the rows"
						text="One scroll bar, the page's. But the bar and the headers scroll away from the rows below them."
					>
						{(id) => (
							<Example labelledBy={id} variants={{ tableHeight: "grows" }} />
						)}
					</Option>
					<Option
						title="C. Grow, with the headers stuck to the top of the window"
						text="One scroll bar, and the headers stay in sight. Suits a table that is the whole page. But the bar scrolls away, and on a screen too narrow for the table the headers scroll away too."
					>
						{(id) => (
							<Example labelledBy={id} variants={{ tableHeight: "page" }} />
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="All the current choices together"
				text="Every A at once, with all seven columns. Find the open issues assigned to Jane Doe."
			>
				<Options stacked>
					<Option title="Every A choice" current>
						{(id) => (
							<div className={styles.shell}>
								<div className={styles.shellHeader}>
									<Typography className={appStyles.heading}>
										Issue tracker
									</Typography>
									<Divider
										orientation="vertical"
										role="presentation"
										className={styles.shellDivider}
									/>
									<Typography color="textSecondary">
										Riverside project
									</Typography>
								</div>
								<div className={styles.shellBody}>
									<Example labelledBy={id} hiddenColumns={[]} />
								</div>
							</div>
						)}
					</Option>
				</Options>
			</Question>
		</>
	);
}
