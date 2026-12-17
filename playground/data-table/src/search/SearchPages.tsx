/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Typography from "@mui/material/Typography";
import { NotesGrid } from "../Notes.tsx";
import { Option, Options, PageHeader, Question } from "../pages.tsx";
import { initialRecent } from "./project.ts";
import { countOf } from "./rows.tsx";
import { SearchApp } from "./SearchApp.tsx";
import { SearchPanel } from "./SearchPanel.tsx";

import type { Item } from "./project.ts";
import type { SearchPanelOptions } from "./SearchPanel.tsx";

import appStyles from "../App.module.css";
import styles from "./search.module.css";

const dialogNotes = {
	shown: [
		{
			title: "Press ⌘K, or Ctrl+K on Windows, then type “deck”",
			text: "Each tab says how many results it has. Enter opens the first one.",
		},
		{
			title: "Type “drain /st”, then press Enter, down and Enter",
			text: "Open is ticked, and “drain” is still in the box. You never leave it.",
		},
		{
			title: "Press Show 2 in table",
			text: "The table has the same two clashes. Its place moves up to Riverside bridge, because they are in different spans.",
		},
		{
			title: "Search again, then press Escape",
			text: "The table stays as it was.",
		},
		{
			title: "Open C-102 while the table shows Status: Open",
			text: "Its details say why it isn't in the table.",
		},
	],
	undecided: [
		{
			title: "What does opening a clash or a document do?",
			text: "Now: its details open beside the table, which doesn't change. A document has no page here.",
		},
		{
			title: "Does a saved view clear the table's search?",
			text: "Now: yes, so you see everything the view matches. It doesn't change the place.",
		},
		{
			title: "Can you keep typing after you pick a filter?",
			text: "Now: no. “/status op” is searched as words, so you pick a value with the arrow keys.",
		},
		{
			title: "Should the dialog open with the table's filters?",
			text: "Now: no, it opens empty.",
		},
		{
			title: "What can people search for?",
			text: "Places, clashes and documents are a guess, and so are the fields that documents have.",
		},
		{
			title: "Who runs the screen reader test?",
			text: "Not done yet. It needs a person.",
		},
	],
};

export function SearchDialogPage() {
	return (
		<>
			<PageHeader title="Search dialog">
				Find a place, a clash or a document anywhere in the project, then show
				the clashes you found in the table. The dialog and the filter bar change
				the same filters. Fictional data.
			</PageHeader>
			<section aria-label="Prototype" className={appStyles.question}>
				<SearchApp shortcut demoControls />
			</section>
			<NotesGrid
				shownTitle="Things to try"
				shown={dialogNotes.shown}
				undecided={dialogNotes.undecided}
			/>
		</>
	);
}

// ----------------------------------------------------------------------------

const drainClashes: SearchPanelOptions = {
	initialText: "drain",
	initialTab: "clashes",
	initialConditions: { status: ["Open"] },
};
const collisionsOnly = { type: ["Collision"] };

export function SearchChoicesPage() {
	return (
		<>
			<PageHeader title="Search choices">
				Five choices, and none is made yet. A is the suggestion each time. The
				search dialog page uses every A.
			</PageHeader>

			<Question
				title="1. A dialog or a list?"
				text="Press the search box in each header, then type “deck”."
			>
				<Options>
					<Option
						title="A. A dialog"
						text="Has room for tabs and filters. But it covers the table."
					>
						{() => <SearchApp headingLevel={4} />}
					</Option>
					<Option
						title="B. A list under the box"
						text="Simpler, and you still see the table. But it has no room for filters, so it can't show clashes in the table."
					>
						{() => <SearchApp headingLevel={4} surface="list" />}
					</Option>
				</Options>
			</Question>

			<Question
				title="2. What does “Show in table” do to the table's filters?"
				text="Each table starts with Type: Collision. Press the search box, then the Show button."
			>
				<Options>
					<Option
						title="A. Replaces them"
						text="You get the number on the button. But the filters you had are gone."
					>
						{() => (
							<SearchApp
								headingLevel={4}
								initialConditions={collisionsOnly}
								panel={drainClashes}
							/>
						)}
					</Option>
					<Option
						title="B. Adds to them"
						text="Keeps your filters and your place. But you may get fewer than the button said, and here you get none."
					>
						{() => (
							<SearchApp
								headingLevel={4}
								initialConditions={collisionsOnly}
								panel={drainClashes}
								showInTable="add"
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="3. Where do the filters sit?"
				text="On a phone, both use the button."
			>
				<Options>
					<Option
						title="A. In a column beside the results"
						text="Always in sight, one press each. But rows get less width."
					>
						{(id) => <PanelExample labelledBy={id} {...drainClashes} />}
					</Option>
					<Option
						title="B. Behind a Filter button"
						text="Rows get the full width. But each change takes more presses."
					>
						{(id) => (
							<PanelExample
								labelledBy={id}
								{...drainClashes}
								filterPlacement="button"
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="4. Is the first row highlighted?"
				text="Click in each box, then press Enter."
			>
				<Options>
					<Option
						title="A. At once"
						text="Enter opens it, so a good first result takes one key. But Enter can open something you didn't look at."
					>
						{(id) => <PanelExample labelledBy={id} initialText="deck" />}
					</Option>
					<Option
						title="B. Only after you press down"
						text="Nothing opens by accident. But every result takes one more key."
					>
						{(id) => (
							<PanelExample
								labelledBy={id}
								initialText="deck"
								highlightFirst={false}
							/>
						)}
					</Option>
				</Options>
			</Question>

			<Question
				title="5. What happens after you pick a filter with “/”?"
				text="Click in each box, then press Enter to pick Status."
			>
				<Options>
					<Option
						title="A. Its values are listed"
						text="Your hands stay in the box. But it is a second list of the same values."
					>
						{(id) => <PanelExample labelledBy={id} initialText="drain /st" />}
					</Option>
					<Option
						title="B. Focus moves to its ticks"
						text="One list of values, and you can tick several. But you leave the box. A phone has no ticks in sight, so there it works like A."
					>
						{(id) => (
							<PanelExample
								labelledBy={id}
								initialText="drain /st"
								afterField="ticks"
							/>
						)}
					</Option>
				</Options>
			</Question>
		</>
	);
}

// ----------------------------------------------------------------------------

interface PanelExampleProps extends SearchPanelOptions {
	labelledBy: string;
}

/** The inside of the dialog on the page itself, so two can be compared. */
function PanelExample(props: PanelExampleProps) {
	const { labelledBy, ...options } = props;
	const [message, setMessage] = React.useState("");
	return (
		<div role="group" aria-labelledby={labelledBy}>
			<div className={styles.examplePanel}>
				<SearchPanel
					{...options}
					recent={initialRecent}
					onOpen={(item) => setMessage(`Opened ${getItemName(item)}.`)}
					onShowInTable={({ matches }) =>
						setMessage(
							`Showed ${countOf(matches.length, "clash", "clashes")} in the table.`,
						)
					}
				/>
			</div>
			<Typography
				role="status"
				color="textSecondary"
				className={styles.exampleMessage}
			>
				{message}
			</Typography>
		</div>
	);
}

function getItemName(item: Item) {
	switch (item.kind) {
		case "place":
			return item.place.path;
		case "clash":
			return item.clash.id;
		case "document":
			return item.document.name;
		case "view":
			return item.view.name;
	}
}
