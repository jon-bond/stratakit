/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { Option, Options, PageHeader, Question } from "../pages.tsx";
import { IssueResults, useIssueFilters } from "./IssueResults.tsx";
import { accounts } from "./issues.ts";

import type { IssueColumnId } from "./IssueTable.tsx";
import type { IssueVariants } from "./issueVariants.ts";
import type { Conditions } from "./useCollectionFilters.ts";

const taskColumns: IssueColumnId[] = [
	"opened",
	"usersAffected",
	"highPriority",
];

const statusAndJane: Conditions = {
	status: ["Open", "In review"],
	assignee: [accounts[0].id],
};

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
			/>
		</div>
	);
}

export function FilterChoicesPage() {
	return (
		<>
			<PageHeader title="Filter choices">
				Ten choices, and none is made yet. A is the suggestion each time. The
				Filter bar page uses every A. The first five are live: in each pair,
				find the open issues assigned to Jane Doe. Fictional data.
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
				text="Both start with Open, In review and Jane Doe. Drop In review."
			>
				<Options>
					<Option
						title="A. One editable chip for each field"
						text="Few chips, and a press edits the whole field. But dropping one value takes two steps."
						current
					>
						{(id) => <Example labelledBy={id} conditions={statusAndJane} />}
					</Option>
					<Option
						title="B. One chip for each chosen value"
						text="Each value goes in one press. But a long selection fills the row with chips."
					>
						{(id) => (
							<Example
								labelledBy={id}
								conditions={statusAndJane}
								variants={{ chipPerValue: true }}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question title="6. How are values combined?">
				<Options>
					<Option title="A. Any value in a field, all fields together" current>
						{() => null}
					</Option>
					<Option title="B. People choose AND or OR">{() => null}</Option>
				</Options>
			</Question>

			<Question title="7. How do people choose dates?">
				<Options>
					<Option title="A. Presets and a custom range" current>
						{() => null}
					</Option>
					<Option title="B. A custom range only">{() => null}</Option>
				</Options>
			</Question>

			<Question title="8. How do people filter by high priority?">
				<Options>
					<Option title="A. Any, Yes or No" current>
						{() => null}
					</Option>
					<Option title="B. A High priority only checkbox">{() => null}</Option>
				</Options>
			</Question>

			<Question title="9. What happens when nothing matches?">
				<Options>
					<Option title="A. Keep the headers and offer Clear filters" current>
						{() => null}
					</Option>
					<Option title="B. Replace the table with an empty state">
						{() => null}
					</Option>
				</Options>
			</Question>

			<Question title="10. What happens when a filtered column is hidden?">
				<Options>
					<Option title="A. Keep the filter and its chip" current>
						{() => null}
					</Option>
					<Option title="B. Remove the filter">{() => null}</Option>
				</Options>
			</Question>
		</>
	);
}
