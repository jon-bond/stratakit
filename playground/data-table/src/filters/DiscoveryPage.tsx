/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// This page is public. Keep internal products, sources and links out of it, and
// don't name the companies whose screens were counted.
import * as React from "react";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { PageHeader, Question } from "../pages.tsx";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const screenGroups = [
	{
		title: "Filter bars",
		rows: [
			["Filter button beside search", 9, 12],
			["Saved views or presets", 6, 12],
			["Chips that name the field", 4, 12],
		],
	},
	{
		title: "Phone sheets",
		rows: [
			["Fixed action at the bottom", 8, 8],
			["Clear or reset beside it", 5, 8],
			["Result count on the action or header", 3, 8],
		],
	},
	{
		title: "Empty states",
		rows: [
			["Clear or reset action", 8, 8],
			["Chips still visible", 6, 8],
		],
	},
	{
		title: "Rule builders",
		rows: [
			["Two levels or fewer", 10, 10],
			["Any or all logic", 7, 10],
		],
	},
	{
		title: "Column menus",
		rows: [["Operator per condition", 5, 8]],
	},
	{
		title: "Map layouts",
		rows: [["Result count shown", 5, 6]],
	},
] satisfies { title: string; rows: [string, number, number][] }[];

const tools = [
	[
		"TanStack Table 9",
		"Filtering is built in. With server data, the app runs the query and goes back to page one itself.",
	],
	[
		"MUI Data Grid, free version",
		"One filter condition at a time. Filters on several fields need the paid version.",
	],
	[
		"MUI quick filter",
		"Skips hidden columns by default, so the searched fields have to be set on purpose.",
	],
	["AG Grid", "Turning on its advanced filter turns off its column filters."],
	[
		"Cloudscape",
		"Its guidance is to filter the whole collection, not only the items on screen.",
	],
];

const rules = [
	{
		title: "Every layout shares the filters",
		text: "Changing between table, cards and list keeps the scope, search and filters.",
		seenIn: "Cards and list",
	},
	{
		title: "The scope is not a filter",
		text: "It has its own label beside the count, and clearing filters never changes it.",
		seenIn: "Filter bar",
	},
	{
		title: "Chips say “Field: value” and do two things",
		text: "The text reopens the list and a separate button removes the filter. A chip stays when its column is hidden.",
		seenIn: "Both",
	},
	{
		title: "The Filter button counts fields",
		text: "Not ticks, the search or the scope, so its number matches the chips.",
		seenIn: "Both",
	},
	{
		title: "Filters act at once on loaded data",
		text: "An Apply button would only add a click. Slow requests and phone sheets are different, and come later.",
		seenIn: "Both",
	},
	{
		title: "Column headers edit the same filter",
		text: "There is one Status filter, so the header, the chip and the Filter button can't disagree.",
		seenIn: "Filter bar",
	},
	{
		title: "Search says what it looks in",
		text: "IDs match from the start and names match anywhere. Hiding a column doesn't change what is searched.",
		seenIn: "Both",
	},
	{
		title: "Empty results say why",
		text: "No match, nothing in the scope and a failed load each need a different next step.",
		seenIn: "Filter bar",
	},
];

const terms = [
	[
		"Scope",
		"The part of the records being looked at, set outside the filter bar.",
	],
	["Condition", "One field and its values. On screen it is called a filter."],
	["Layout", "Table, cards, list or map. Never “view”."],
	["Model view", "What the 3D model is showing. It can set the scope."],
	["Saved view", "A named set of search, filters, sort and columns."],
	["Clear filters", "Removes every filter. Keeps the search and the scope."],
	["Reset", "Goes back to the saved view as it was saved."],
];

export function DiscoveryPage() {
	const toolsId = React.useId();
	const rulesId = React.useId();
	return (
		<>
			<PageHeader title="Filters: what we found">
				What we looked at before drawing anything, and what we decided from it.
				The prototypes come after.
			</PageHeader>

			<Question title="The problem">
				<div className={styles.callout}>
					<Typography
						variant="subtitle-lg"
						render={<p />}
						className={appStyles.heading}
					>
						StrataKit has the parts of a filter bar, but no shared way to put
						them together or hold their state.
					</Typography>
					<Typography>
						A good answer lets people always say why a record is missing,
						whichever layout they are in.
					</Typography>
				</div>
			</Question>

			<Question
				title="Products show what is filtered, and how to undo it"
				text="We looked at 52 screens from published products. Each bar counts the screens in one group that show the pattern. They were picked by relevance, so they describe this sample, not how common a pattern is."
			>
				<div className={styles.barGroups}>
					{screenGroups.map((group) => (
						<ScreenGroup key={group.title} {...group} />
					))}
				</div>
			</Question>

			<Question
				title="No table engine should own the filters"
				text="Each tool filters in its own way, so the filters sit outside the table. This comes from their public documentation, read in December 2026."
			>
				<div className={appStyles.frame}>
					<TableContainer>
						<Table aria-labelledby={toolsId}>
							<caption id={toolsId} className={appStyles.visuallyHidden}>
								What existing tools do
							</caption>
							<TableHead>
								<TableRow>
									<TableCell>Tool</TableCell>
									<TableCell>What it does</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{tools.map(([tool, text]) => (
									<TableRow key={tool}>
										<TableCell render={<th />} scope="row">
											{tool}
										</TableCell>
										<TableCell>{text}</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</TableContainer>
				</div>
			</Question>

			<Question title="Filter once, then show it any way">
				<ol className={styles.flow}>
					<FlowStep title="1. Several ways to edit">
						<li>Quick filter, for one frequent choice</li>
						<li>Column header, while comparing rows</li>
						<li>Filter button and chips, for several fields</li>
					</FlowStep>
					<FlowStep title="2. One set of filters">
						<li>Scope: All issues</li>
						<li>Search: “sync”</li>
						<li>
							Filters: Status is Open or In review, and Assigned to is Jane Doe
						</li>
					</FlowStep>
					<FlowStep title="3. Every layout reads it">
						<li>Table, cards and list show the same records</li>
						<li>The count covers everything in the scope</li>
						<li>Each layout keeps its own hidden columns</li>
					</FlowStep>
				</ol>
			</Question>

			<Question
				title="Show every option, or offer a picker"
				text="The filter list depends on how many values a field has. The Filter bar, Cards and list, and Choices prototypes all use issues as their data."
			>
				<ul className={styles.plainList}>
					<li>
						<strong>Short, fixed lists show every option.</strong> Status has 4
						values, so it is a list of checkboxes.
					</li>
					<li>
						<strong>Long or growing lists offer a picker.</strong> With 1,000+
						accounts, people type a name or login to find one. Logins show
						beside names, so two people called Jane Doe can be told apart.
					</li>
					<li>
						<strong>Dates offer presets and a custom range.</strong> Presets
						cover the common cases, and a range covers the rest.
					</li>
					<li>
						<strong>Yes or no fields offer Any, Yes or No.</strong> Any means no
						filter, so it adds no chip.
					</li>
				</ul>
			</Question>

			<Question
				title="The rules the prototypes follow"
				text="These are design proposals. The last column says where to try each one."
			>
				<div className={appStyles.frame}>
					<TableContainer>
						<Table aria-labelledby={rulesId}>
							<caption id={rulesId} className={appStyles.visuallyHidden}>
								Rules the prototypes follow
							</caption>
							<TableHead>
								<TableRow>
									<TableCell>Rule</TableCell>
									<TableCell>What it means</TableCell>
									<TableCell>Prototype</TableCell>
								</TableRow>
							</TableHead>
							<TableBody>
								{rules.map((rule) => (
									<TableRow key={rule.title}>
										<TableCell render={<th />} scope="row">
											{rule.title}
										</TableCell>
										<TableCell>{rule.text}</TableCell>
										<TableCell>{rule.seenIn}</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</TableContainer>
				</div>
			</Question>

			<Question title="Words we use">
				<dl className={styles.terms}>
					{terms.map(([term, meaning]) => (
						<React.Fragment key={term}>
							<dt>{term}</dt>
							<dd>{meaning}</dd>
						</React.Fragment>
					))}
				</dl>
			</Question>

			<Question title="What we can't tell yet">
				<ul className={styles.plainList}>
					<li>
						<strong>No user testing.</strong> The rules rest on product examples
						and published guidance.
					</li>
					<li>
						<strong>No screen reader testing.</strong> What gets announced is
						expected, not checked by a person.
					</li>
					<li>
						<strong>No engineering apps in the sample.</strong> The screens come
						from business and consumer products.
					</li>
					<li>
						<strong>Not built yet:</strong> phone sheets, server data, saved
						views, picking a place in a tree, and advanced rules.
					</li>
				</ul>
			</Question>

			<Question title="Try the prototypes">
				<div className={styles.actions}>
					<Button render={<a href="#/filters/bar" />} nativeButton={false}>
						Filter bar
					</Button>
					<Button render={<a href="#/filters/layouts" />} nativeButton={false}>
						Cards and list
					</Button>
					<Button render={<a href="#/filters/choices" />} nativeButton={false}>
						Choices
					</Button>
					<Button render={<a href="#/filters/ask" />} nativeButton={false}>
						Ask for filters
					</Button>
				</div>
			</Question>
		</>
	);
}

function ScreenGroup(props: (typeof screenGroups)[number]) {
	const { title, rows } = props;
	const titleId = React.useId();
	return (
		<div className={appStyles.frame}>
			<Typography
				id={titleId}
				variant="subtitle-lg"
				render={<h3 />}
				className={appStyles.heading}
			>
				{title}
			</Typography>
			<TableContainer>
				<Table aria-labelledby={titleId}>
					<TableHead className={appStyles.visuallyHidden}>
						<TableRow>
							<TableCell>Pattern</TableCell>
							<TableCell>Share</TableCell>
							<TableCell>Screens</TableCell>
						</TableRow>
					</TableHead>
					<TableBody>
						{rows.map(([pattern, count, total]) => (
							<TableRow key={pattern}>
								<TableCell render={<th />} scope="row">
									{pattern}
								</TableCell>
								<TableCell className={styles.barCell}>
									<div className={styles.track}>
										<div
											className={styles.fill}
											style={
												{ "--share": count / total } as React.CSSProperties
											}
										/>
									</div>
								</TableCell>
								<TableCell className={styles.shareCell}>
									{count} of {total}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</TableContainer>
		</div>
	);
}

function FlowStep(props: { title: string; children: React.ReactNode }) {
	const { title, children } = props;
	return (
		<li className={styles.flowStep}>
			<Typography
				variant="subtitle-lg"
				render={<h3 />}
				className={appStyles.heading}
			>
				{title}
			</Typography>
			<ul className={styles.plainList}>{children}</ul>
		</li>
	);
}
