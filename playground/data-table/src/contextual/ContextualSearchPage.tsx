/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import Link from "@mui/material/Link";
import { svgIssue } from "@stratakit/icons/issue";
import { NotesGrid } from "../Notes.tsx";
import { PageHeader } from "../pages.tsx";
import { ContextualSearch } from "./ContextualSearch.tsx";

import appStyles from "../App.module.css";

const notes = {
	shown: [
		{
			title: "Type “deck” for each target",
			text: "The table starts in North span with Open only on. Issues finds 0 open issues, Places finds 2 places and Project finds 5 results.",
		},
		{
			title: "In Project, press I-124, then Escape twice",
			text: "The preview says Status hides it, because it is closed. Escape closes the preview, then goes back to the table, which is as you left it.",
		},
		{
			title:
				"Type different words for Places and Issues, then move between them",
			text: "Click in a section or Tab into it. The picker follows you, each target shows its own words, and the rows change only when you type or pick.",
		},
		{
			title:
				"Search the project for “miss”, turn on Open only, then press Show 2 in table",
			text: "The summary says the place moves up to Riverside bridge before you press. The table then shows I-122 and I-130, and Undo puts back the place, search and filters.",
		},
		{
			title: "Press Filter, open the Columns tab, then untick Status",
			text: "The column goes, and the rows stay the same: the Status filter still applies, and Open only stays on. Show all columns brings it back.",
		},
		{
			title: "Press ⌘F or Ctrl+F, then press it again",
			text: "The first goes to the search for the section you used last. The second is the browser's own Find. ⌘K or Ctrl+K opens Project.",
		},
	],
	undecided: [
		{
			title: "Does clicking the project's name choose Project?",
			text: "Now: yes, as a trial. The name is a button that opens Project, as the picker and ⌘K do. In a product where the name is a link to the project's home, it could not also do this.",
		},
		{
			title:
				"Is a line of colour enough to show which section the field searches?",
			text: "Now: the section has a coloured line above it, and the picker and the field's hint name the target.",
		},
		{
			title: "Should Project open in place of the table, or over it?",
			text: "Now: in place of the tree and the table, with a line that says the table is unchanged. The Search dialog covers the page instead.",
		},
		{
			title: "Does the project's draft start with the table's filters?",
			text: "Now: no, it starts with none, and the summary lists every filter that would be replaced.",
		},
		{
			title: "What does Enter do in the field?",
			text: "Now: for Places and Project it moves to the first result, and nothing changes until you press that. For Issues the rows already follow the words.",
		},
		{
			title: "How long does Undo stay?",
			text: "Now: until you close it, or change the place, search or filters yourself.",
		},
		{
			title: "Do issues belong to a place?",
			text: "Now: yes, each has a made-up place, so the tree has something to narrow. The table has the same seven columns as the Filter bar page, and none of them is the place.",
		},
		{
			title: "Is the order of each sort right?",
			text: "Now: newest first for Open date, most first for Users affected, and high priority first. The others go up from A or the first status.",
		},
		{
			title: "Do hidden columns apply to cards and the list too?",
			text: "Now: no, only to the table, and the Columns tab is there only with it. The choice is kept when you change layout, but not when you reload the page.",
		},
		{
			title: "Will people look for columns under Filter?",
			text: "Now: Columns is a tab there, which keeps the bar short. Nothing in the bar says that columns are hidden, because the number on Filter counts only filters.",
		},
		{
			title: "Can the ID column be hidden?",
			text: "Now: no. It names each row for screen readers, so its box is always ticked.",
		},
		{
			title: "Should Shift+Tab from the issues keep Issues as the target?",
			text: "Now: no. Going back to the field passes through the tree, so the field arrives on Places. Tab forward from the field goes the same way.",
		},
		{
			title: "Does the field stay in view on a phone while the page scrolls?",
			text: "Now: no, it scrolls away with the project's name. The picker always shows its target in words, but pinning the field would take a fifth of a small screen.",
		},
		{
			title: "When several things hide an issue, is one button right?",
			text: "Now: yes. The preview lists each reason, and one button changes the place, clears the search or removes that one filter, as needed, so the issue is always shown. Undo puts all of it back.",
		},
		{
			title: "Who runs the screen reader test?",
			text: "Not done yet. It needs a person.",
		},
	],
};

/** Hosts the contextual search experiment and its review scenarios. */
export function ContextualSearchPage() {
	return (
		<>
			<PageHeader title="Contextual search">
				One field searches the section you are in: the issues in this place, the
				places in the model tree, or the whole project. Each keeps its own
				words, and nothing from the project changes the table until you say so.
				Compare it with the <Link href="#/search">Search dialog</Link>, which
				searches clashes. Open the{" "}
				<Link href="#/collections">full-page issue tracker</Link> to filter the
				same fictional issues beside the table.
			</PageHeader>
			<section aria-label="Prototype" className={appStyles.question}>
				{/* This product's collection holds issues, so it brings their icon. */}
				<ContextualSearch shortcuts collectionIcon={svgIssue} />
			</section>
			<NotesGrid
				shownTitle="Things to try"
				shown={notes.shown}
				undecided={notes.undecided}
			/>
		</>
	);
}
