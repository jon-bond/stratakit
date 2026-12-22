/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import { svgAdd } from "@stratakit/icons/add";
import { svgArrowDown } from "@stratakit/icons/arrow-down";
import { svgArrowUp } from "@stratakit/icons/arrow-up";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgSave } from "@stratakit/icons/save";
import { svgSorting } from "@stratakit/icons/sorting";
import { svgUndo } from "@stratakit/icons/undo";
import { Icon } from "@stratakit/mui";
import { readSetting, writeSetting } from "../storage.ts";
import { column, columns, defaultOrder, initialView } from "./model.ts";

import type { Column, Order, View } from "./model.ts";

import styles from "./tracker.module.css";

interface PopupProps {
	title: string;
	anchor: HTMLElement | null;
	onClose: () => void;
	children: React.ReactNode;
}

function Popup(props: PopupProps) {
	const { title, anchor, onClose, children } = props;
	return (
		<Popover
			open={!!anchor}
			anchorEl={anchor}
			onClose={onClose}
			anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
			transformOrigin={{ vertical: "top", horizontal: "right" }}
			slotProps={{ paper: { "aria-label": title } }}
		>
			<div className={styles.popup}>
				<div className={styles.panelTitle}>
					<h2>{title}</h2>
					<div className={styles.spacer} />
					<IconButton label="Close" onClick={onClose}>
						<Icon href={svgDismiss} />
					</IconButton>
				</div>
				{children}
			</div>
		</Popover>
	);
}

/** Two levels of sorting, shared by the table, cards and list. */
export function SortControl(props: {
	order: Order[];
	onOrder: (next: Order[]) => void;
}) {
	const { order, onOrder } = props;
	const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
	const [first, second] = order;
	const swap = () => onOrder([second, first]);
	return (
		<>
			<Button
				variant="outlined"
				aria-haspopup="dialog"
				aria-expanded={!!anchor}
				startIcon={<Icon href={svgSorting} />}
				endIcon={<Icon href={first.desc ? svgArrowDown : svgArrowUp} />}
				onClick={(event) => setAnchor(event.currentTarget)}
			>
				{column(first.id).label}
				{second && " +1"}
			</Button>
			<Popup
				title="Order the matches"
				anchor={anchor}
				onClose={() => setAnchor(null)}
			>
				{[first, second].map((item, i) => (
					<div className={styles.sortRow} key={i ? "secondary" : "primary"}>
						<span className={styles.accent}>0{i + 1}</span>
						<TextField
							select
							label={i ? "Then by" : "Sort by"}
							value={item?.id ?? "none"}
							onChange={(event) => {
								const id = event.target.value as Column | "none";
								if (id === "none") onOrder([first]);
								else if (id === item?.id) return;
								else if (second && id === order[1 - i].id) swap();
								else {
									const next = order.slice();
									next[i] = defaultOrder(id);
									onOrder(next);
								}
							}}
						>
							{i === 1 && <MenuItem value="none">None</MenuItem>}
							{columns.map(({ id, label }) => (
								<MenuItem
									key={id}
									value={id}
									disabled={id === order[1 - i]?.id && !second}
								>
									{label}
								</MenuItem>
							))}
						</TextField>
						<TextField
							select
							label={i ? "Second direction" : "Direction"}
							disabled={!item}
							value={item?.desc ? "desc" : "asc"}
							onChange={(event) =>
								onOrder(
									order.map((entry, index) =>
										i === index
											? { ...entry, desc: event.target.value === "desc" }
											: entry,
									),
								)
							}
						>
							<MenuItem value="asc">Ascending</MenuItem>
							<MenuItem value="desc">Descending</MenuItem>
						</TextField>
						<IconButton
							disabled={!second}
							label={i ? "Move up" : "Move down"}
							onClick={swap}
						>
							<Icon href={i ? svgArrowUp : svgArrowDown} />
						</IconButton>
					</div>
				))}
				<div className={styles.muted}>
					Shift + click a second header to break ties.
				</div>
			</Popup>
		</>
	);
}

interface SavedViewsProps {
	anchor: HTMLElement | null;
	onClose: () => void;
	create: boolean;
	current: View;
	restore: (view: View) => void;
}

const storageKey = "riverside-views-v1";
interface SavedView {
	name: string;
	view: View;
}

function isSavedView(item: Partial<SavedView> | null): item is SavedView {
	const view = item?.view;
	return (
		typeof item?.name === "string" &&
		typeof view?.search === "string" &&
		Array.isArray(view.hidden) &&
		view.hidden.every((id) => columns.some((column) => column.id === id)) &&
		Array.isArray(view.order) &&
		view.order.length > 0 &&
		view.order.every(
			(sort) =>
				typeof sort?.desc === "boolean" &&
				columns.some((column) => column.id === sort.id),
		) &&
		view.conditions !== null &&
		typeof view.conditions === "object" &&
		!Array.isArray(view.conditions) &&
		Object.values(view.conditions).every(
			(values) =>
				Array.isArray(values) &&
				values.every((value) => typeof value === "string"),
		)
	);
}

function readViews(): SavedView[] {
	const stored = readSetting(storageKey);
	if (stored) {
		try {
			const parsed: unknown = JSON.parse(stored);
			if (Array.isArray(parsed)) {
				const views = parsed.filter(isSavedView);
				if (views.length) return views;
			}
		} catch {
			// Leave unreadable storage untouched until the user saves a view.
		}
	}
	return [{ name: "Closed by impact", view: initialView }];
}

/** A saved view restores the table settings while leaving the place and layout alone. */
export function SavedViews(props: SavedViewsProps) {
	const { anchor, onClose, create, current, restore } = props;
	const [views, setViews] = React.useState(readViews);
	const [selected, setSelected] = React.useState(0);
	const [naming, setNaming] = React.useState(false);
	const [name, setName] = React.useState("");
	const [saveFailed, setSaveFailed] = React.useState(false);
	const active = views[selected];
	const modified = JSON.stringify(active.view) !== JSON.stringify(current);
	const duplicate = views.some(
		(item) => item.name.toLowerCase() === name.trim().toLowerCase(),
	);
	const close = () => {
		setSaveFailed(false);
		setNaming(false);
		setName("");
		onClose();
	};
	const save = (next: SavedView[], index: number) => {
		if (!writeSetting(storageKey, JSON.stringify(next))) {
			setSaveFailed(true);
			return;
		}
		setViews(next);
		setSelected(index);
		close();
	};
	return (
		<Popup
			title={create || naming ? "Save as view" : "Return to a saved view"}
			anchor={anchor}
			onClose={close}
		>
			{saveFailed && (
				<p role="alert">
					Couldn’t save this view. Check browser storage and try again.
				</p>
			)}
			{create || naming ? (
				<form
					className={styles.dates}
					onSubmit={(event) => {
						event.preventDefault();
						if (name.trim() && !duplicate)
							save(
								[...views, { name: name.trim(), view: current }],
								views.length,
							);
					}}
				>
					<TextField
						autoFocus
						label="View name"
						value={name}
						onChange={(event) => setName(event.target.value)}
						error={duplicate}
						helperText={duplicate ? "Choose a different name." : undefined}
					/>
					<Button
						color="primary"
						type="submit"
						disabled={!name.trim() || duplicate}
					>
						Save view
					</Button>
				</form>
			) : (
				<>
					{views.map((item, index) => (
						<div className={styles.row} key={item.name}>
							<Button
								variant="text"
								onClick={() => {
									setSelected(index);
									restore(item.view);
									close();
								}}
							>
								{item.name}
							</Button>
							{index === selected && modified && (
								<>
									<span className={styles.badge}>Modified</span>
									<div className={styles.spacer} />
									<Button
										color="primary"
										variant="text"
										startIcon={<Icon href={svgUndo} />}
										onClick={() => {
											restore(active.view);
											close();
										}}
									>
										Reset
									</Button>
								</>
							)}
						</div>
					))}
					<div className={styles.muted}>
						Reset restores search, filters, sort and columns. Your place and
						layout stay as they are.
					</div>
					<div className={styles.row}>
						<Button
							variant="text"
							startIcon={<Icon href={svgAdd} />}
							onClick={() => setNaming(true)}
						>
							Save as new view
						</Button>
						<div className={styles.spacer} />
						<Button
							color="primary"
							disabled={!modified}
							startIcon={<Icon href={svgSave} />}
							onClick={() =>
								save(
									views.map((item, i) =>
										i === selected ? { ...item, view: current } : item,
									),
									selected,
								)
							}
						>
							Update view
						</Button>
					</div>
				</>
			)}
		</Popup>
	);
}
