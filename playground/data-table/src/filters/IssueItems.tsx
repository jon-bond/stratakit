/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Cards and a list for issues. Like the table, neither filters anything itself.
import * as React from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Typography from "@mui/material/Typography";
import { describeAccount, formatDate, getAccount } from "./issues.ts";

import type { Issue } from "./issues.ts";
import type { FieldValueOptions } from "./layouts.tsx";
import type { CollectionFilters } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

interface IssueItemsProps extends FieldValueOptions {
	filters: CollectionFilters<Issue>;
	labelledBy: string;
}

interface IssueCardsProps extends IssueItemsProps {
	headingLevel: 2 | 3 | 5;
}

export function IssueCards(props: IssueCardsProps) {
	const { filters, labelledBy, headingLevel, ...options } = props;
	const baseId = React.useId();
	return (
		// Safari drops the list role when a list has no bullets.
		<ul role="list" aria-labelledby={labelledBy} className={styles.cards}>
			{filters.matches.map((issue) => {
				const titleId = `${baseId}-${issue.id}`;
				return (
					<li key={issue.id}>
						<Card
							render={<article aria-labelledby={titleId} />}
							className={styles.card}
						>
							<CardContent className={styles.cardContent}>
								<Typography
									id={titleId}
									variant="subtitle-lg"
									render={
										headingLevel === 2 ? (
											<h2 />
										) : headingLevel === 3 ? (
											<h3 />
										) : (
											<h5 />
										)
									}
									color="textPrimary"
								>
									{issue.id}
								</Typography>
								<Typography>{issue.title}</Typography>
								<IssueFieldValues
									issue={issue}
									filters={filters}
									{...options}
								/>
							</CardContent>
						</Card>
					</li>
				);
			})}
		</ul>
	);
}

export function IssueList(props: IssueItemsProps) {
	const { filters, labelledBy, ...options } = props;
	return (
		<List aria-labelledby={labelledBy} role="list">
			{filters.matches.map((issue) => (
				<ListItem key={issue.id} className={styles.listItem}>
					<Typography render={<strong />} className={styles.listId}>
						{issue.id}
					</Typography>
					<Typography render={<span />} className={styles.listElements}>
						{issue.title}
					</Typography>
					<IssueFieldValues issue={issue} filters={filters} {...options} />
				</ListItem>
			))}
		</List>
	);
}

interface IssueFieldValuesProps extends FieldValueOptions {
	issue: Issue;
	filters: CollectionFilters<Issue>;
}

/** What a column would show: the account's name with its login, a readable date. */
export function displayValue(opts: {
	fieldId: string;
	issue: Issue;
	raw: string;
}) {
	const { fieldId, issue, raw } = opts;
	if (fieldId === "assignee") {
		const account = getAccount(issue.assignee);
		return account ? describeAccount(account) : raw;
	}
	if (fieldId === "opened") return formatDate(issue.opened);
	return raw;
}

/** Cards and lists have no column headers, so each value says what it is. */
function IssueFieldValues(props: IssueFieldValuesProps) {
	const { issue, filters, fieldNames, markFiltered } = props;
	return (
		<dl
			className={`${styles.fieldValues} ${fieldNames ? "" : styles.fieldTags}`}
		>
			{filters.fields.map((field) => {
				const value = displayValue({
					fieldId: field.id,
					issue,
					raw: field.getValue(issue),
				});
				return (
					<div key={field.id}>
						<dt className={fieldNames ? undefined : appStyles.visuallyHidden}>
							{field.label}
							{markFiltered && filters.conditions[field.id] && " (filtered)"}:{" "}
						</dt>
						<dd>{fieldNames ? value : <Chip size="small" label={value} />}</dd>
					</div>
				);
			})}
		</dl>
	);
}
