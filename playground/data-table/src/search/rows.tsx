/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Every row reads the same way: an icon for its kind, its name, where it is, then
// the one fact that helps you choose.
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import { svgClash } from "@stratakit/icons/clash";
import { svgDocument } from "@stratakit/icons/document";
import { svgLocation } from "@stratakit/icons/location";
import { svgSavedViews } from "@stratakit/icons/saved-views";
import { Icon } from "@stratakit/mui";
import { clashFields, matchesClash } from "../filters/clashes.ts";
import {
	documents,
	getItemKey,
	isInPlace,
	matchesName,
	places,
	projectClashes,
	savedViews,
} from "./project.ts";

import type * as React from "react";
import type { Item } from "./project.ts";

import appStyles from "../App.module.css";
import styles from "./search.module.css";

export interface Row {
	/** Unique. The list uses it to tell rows apart. */
	key: string;
	/** Rows with the same heading are listed under it. */
	group?: string;
	icon?: string;
	name: string;
	/** Whether the name is a filter, as in "Filter by Status". */
	isFilter?: boolean;
	where?: string;
	detail?: string;
	/** What was typed, to show in bold. */
	typed?: string;
	onPick: () => void;
}

export const countOf = (count: number, one: string, many: string) =>
	`${count} ${count === 1 ? one : many}`;

// ----------------------------------------------------------------------------

interface ItemRowOptions {
	typed?: string;
	group?: string;
	/** Whether a clash shows its type after its status. */
	withType?: boolean;
	onOpen: (item: Item) => void;
}

export function getItemRow(item: Item, options: ItemRowOptions): Row {
	const { typed, group, withType, onOpen } = options;
	const shared = {
		key: getItemKey(item),
		typed,
		group,
		onPick: () => onOpen(item),
	};
	switch (item.kind) {
		case "place": {
			const { name, where, path } = item.place;
			const count = projectClashes.filter((clash) =>
				isInPlace(clash, path),
			).length;
			return {
				...shared,
				icon: svgLocation,
				name,
				where,
				detail: countOf(count, "clash", "clashes"),
			};
		}
		case "clash": {
			const { id, elements, span, status, type } = item.clash;
			return {
				...shared,
				icon: svgClash,
				name: `${id} ${elements}`,
				where: span,
				detail: withType ? `${status}, ${type}` : status,
			};
		}
		case "document": {
			const { name, folder, fileType } = item.document;
			return {
				...shared,
				icon: svgDocument,
				name,
				where: folder,
				detail: fileType,
			};
		}
		case "view": {
			const { name, conditions } = item.view;
			return {
				...shared,
				icon: svgSavedViews,
				name,
				where: clashFields
					.filter(({ id }) => conditions[id])
					.map(({ id, label }) => `${label}: ${conditions[id].join(", ")}`)
					.join(", "),
			};
		}
	}
}

/** Everything in the project that matches the words. With no words, everything. */
export function findInProject(words: string) {
	return {
		places: places.filter((place) => matchesName(place, words)),
		clashes: words
			? projectClashes.filter((clash) => matchesClash(clash, words))
			: projectClashes,
		documents: documents.filter((document) => matchesName(document, words)),
	};
}

interface AllRowsOptions {
	words: string;
	recent: Item[];
	onOpen: (item: Item) => void;
}

/** Every kind under its own heading. With no words, what was used last. */
export function getAllRows(options: AllRowsOptions): Row[] {
	const { words, recent, onOpen } = options;
	if (!words) {
		return [
			...recent.map((item) => getItemRow(item, { group: "Recent", onOpen })),
			...savedViews.map((view) =>
				getItemRow(
					{ kind: "view", view },
					{ group: "Saved views for clashes", onOpen },
				),
			),
		];
	}
	const found = findInProject(words);
	return [
		...found.places.map((place) =>
			getItemRow(
				{ kind: "place", place },
				{ group: "Places", typed: words, onOpen },
			),
		),
		...found.clashes.map((clash) =>
			getItemRow(
				{ kind: "clash", clash },
				{ group: "Clashes", typed: words, onOpen },
			),
		),
		...found.documents.map((document) =>
			getItemRow(
				{ kind: "document", document },
				{ group: "Documents", typed: words, onOpen },
			),
		),
	];
}

// ----------------------------------------------------------------------------

type OptionProps = React.HTMLAttributes<HTMLLIElement> & { key: React.Key };

/** For Autocomplete's `renderOption`. */
export function renderRow(props: OptionProps, row: Row) {
	const { key, className, ...rest } = props;
	const { icon, name, isFilter, where, detail, typed } = row;
	return (
		<li key={key} {...rest} className={`${className} ${styles.row}`}>
			{icon && <Icon href={icon} className={styles.rowIcon} />}
			<span className={styles.rowName}>
				{isFilter ? (
					<>
						Filter by{" "}
						<Chip
							size="small"
							variant="outlined"
							label={<Highlight text={name} typed={typed} atWordStart />}
						/>
					</>
				) : (
					<Highlight text={name} typed={typed} />
				)}
			</span>
			{/* The commas are for screen readers, which read the row as one line. */}
			<span className={styles.rowWhere}>
				{where && (
					<>
						<span className={appStyles.visuallyHidden}>, </span>
						{where}
					</>
				)}
			</span>
			{detail && (
				<span className={styles.rowDetail}>
					<span className={appStyles.visuallyHidden}>, </span>
					{detail}
				</span>
			)}
			<span aria-hidden className={styles.rowKey}>
				<Key>↵</Key>
			</span>
		</li>
	);
}

interface RenderGroupParams {
	key: React.Key;
	group: string;
	children?: React.ReactNode;
}

/** For Autocomplete's `renderGroup`. A list of options can only hold groups and options. */
export function renderGroup(params: RenderGroupParams) {
	const { key, group, children } = params;
	return (
		<li key={key} role="presentation" className={styles.group}>
			<Typography
				variant="body-sm"
				render={<div />}
				aria-hidden
				className={styles.groupLabel}
			>
				{group}
			</Typography>
			<ul role="group" aria-label={group} className={styles.groupList}>
				{children}
			</ul>
		</li>
	);
}

interface HighlightProps {
	text: string;
	typed?: string;
	/** Looks only at the starts of words, as filter names do. */
	atWordStart?: boolean;
}

function Highlight(props: HighlightProps) {
	const { text, typed, atWordStart } = props;
	if (!typed) return text;
	const start = atWordStart
		? ` ${text}`.toLowerCase().indexOf(` ${typed.toLowerCase()}`)
		: text.toLowerCase().indexOf(typed.toLowerCase());
	if (start < 0) return text;
	const end = start + typed.length;
	return (
		<>
			{text.slice(0, start)}
			<strong className={appStyles.heading}>{text.slice(start, end)}</strong>
			{text.slice(end)}
		</>
	);
}

/** A key, drawn. Hide it from screen readers unless it is part of a sentence. */
export function Key(props: { children: React.ReactNode }) {
	return (
		<Typography variant="body-sm" render={<kbd />} className={styles.key}>
			{props.children}
		</Typography>
	);
}
