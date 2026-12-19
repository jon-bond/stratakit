/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import Link from "@mui/material/Link";
import { svgClash } from "@stratakit/icons/clash";
import { NotesGrid } from "../Notes.tsx";
import { PageHeader } from "../pages.tsx";
import { ContextualSearch } from "./ContextualSearch.tsx";

import appStyles from "../App.module.css";

const notes = {
	shown: [
		{
			title: "Type “deck” for each target",
			text: "The table starts in North span with Open only ticked. Clashes finds 0 open clashes, Places finds 2 places and Project finds 4 results.",
		},
		{
			title: "In Project, press C-102, then Escape twice",
			text: "The preview says Status hides it, because it is resolved. Escape closes the preview, then goes back to the table, which is as you left it.",
		},
		{
			title:
				"Type different words for Places and Clashes, then move between them",
			text: "Click in a section or Tab into it. The picker follows you, each target shows its own words, and the rows change only when you type or pick.",
		},
		{
			title:
				"Search the project for “drain”, tick Open only, then press Show 2 in table",
			text: "The summary says the place moves up to Riverside bridge before you press. The table then shows C-101 and C-201, and Undo puts back the place, search and filters.",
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
			text: "Now: for Places and Project it moves to the first result, and nothing changes until you press that. For Clashes the rows already follow the words.",
		},
		{
			title: "How long does Undo stay?",
			text: "Now: until you close it, or change the place, search or filters yourself.",
		},
		{
			title: "Are Assigned to and Sort right for clashes?",
			text: "Both were added to try this: a filter with a search inside it, and an order for a handoff to keep. The names are made up.",
		},
		{
			title: "Should Shift+Tab from the clashes keep Clashes as the target?",
			text: "Now: no. Going back to the field passes through the tree, so the field arrives on Places. Tab forward from the field goes the same way.",
		},
		{
			title: "Does the field stay in view on a phone while the page scrolls?",
			text: "Now: no, it scrolls away with the project's name. The picker always shows its target in words, but pinning the field would take a fifth of a small screen.",
		},
		{
			title: "When several things hide a clash, is one button right?",
			text: "Now: yes. The preview lists each reason, and one button changes the place, clears the search or removes that one filter, as needed, so the clash is always shown. Undo puts all of it back.",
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
				One field searches the section you are in: the clashes in this place,
				the places in the model tree, or the whole project. Each keeps its own
				words, and nothing from the project changes the table until you say so.
				Compare it with the <Link href="#/search">Search dialog</Link>.
				Fictional data.
			</PageHeader>
			<section aria-label="Prototype" className={appStyles.question}>
				{/* This product's collection holds clashes, so it brings their icon. */}
				<ContextualSearch shortcuts collectionIcon={svgClash} />
			</section>
			<NotesGrid
				shownTitle="Things to try"
				shown={notes.shown}
				undecided={notes.undecided}
			/>
		</>
	);
}
