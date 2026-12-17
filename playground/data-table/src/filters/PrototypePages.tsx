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
import {
	clashes,
	clashFields,
	isInSpan,
	matchesClash,
	spans,
} from "./clashes.ts";
import { IssueResults, useIssueFilters } from "./IssueResults.tsx";
import { useCollectionFilters } from "./useCollectionFilters.ts";

import type { IssueResultsProps } from "./IssueResults.tsx";
import type { IssueColumnId } from "./IssueTable.tsx";
import type { Conditions } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const twoFilters: Conditions = { status: ["Open"], highPriority: ["Yes"] };
const oneFilter: Conditions = { status: ["Open"] };

export function LayoutsPage() {
	return (
		<>
			<PageHeader title="Cards and list">
				Search or filter, then change the layout at the end of the bar. The same
				issues stay, because the filters belong to the issues and not to the
				table.
			</PageHeader>
			<ClashBarPrototype />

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
						text="One line, so results start higher. But it changes how issues look, beside tools that change which ones you see."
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

/** The clashes, which Ask and Search still use. */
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

/** The issues inside an app, with a control for what the app can't show by itself. */
function ClashBarPrototype() {
	const filters = useIssueFilters();
	const [layout, setLayout] =
		React.useState<IssueResultsProps["layout"]>("cards");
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
						layout={layout}
						onLayoutChange={setLayout}
						hiddenColumns={hiddenColumns}
						shortcut
					/>
				</div>
			</div>
		</section>
	);
}

interface ExampleProps
	extends Omit<IssueResultsProps, "filters" | "onLayoutChange"> {
	conditions: Conditions;
}

/** One option, with filters and a layout of its own. */
function Example(props: ExampleProps) {
	const { conditions, layout: initialLayout, ...rest } = props;
	const filters = useIssueFilters(conditions);
	const [layout, setLayout] = React.useState(initialLayout);
	return (
		<div className={appStyles.frame}>
			<IssueResults
				{...rest}
				filters={filters}
				layout={layout}
				onLayoutChange={setLayout}
				headingLevel={4}
			/>
		</div>
	);
}
