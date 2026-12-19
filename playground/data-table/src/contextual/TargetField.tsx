/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// One field for every search, with a picker beside it that always says what the
// next search covers.
import * as React from "react";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { svgSearch } from "@stratakit/icons/search";
import { Icon } from "@stratakit/mui";
import { describeShortcut, findShortcut } from "../filters/useFindShortcut.ts";
import { projectName } from "../search/project.ts";
import { targetLabels, targetOrder } from "./model.ts";
import { TargetIcon } from "./shared.tsx";

import type { Target } from "./model.ts";

import appStyles from "../App.module.css";
import filterStyles from "../filters/filters.module.css";
import styles from "./contextual.module.css";

export const projectShortcut = describeShortcut("K");

interface TargetFieldProps {
	/** Destination chosen by the picker or the last active section. */
	target: Target;
	/** Query belonging to the active target. */
	text: string;
	/** The place, which is all that a search for clashes covers. */
	scope: string;
	/** Updates only the active query. */
	onTextChange: (text: string) => void;
	/** A choice in the picker. The words of every target stay as they are. */
	onTargetChange: (target: Target) => void;
	/** Searches the project for the words in the field. Leave out with no words. */
	onCarry?: () => void;
	/** Down or Enter, for a target whose results are a list to move into. */
	onEnterResults?: () => void;
	/** Shared field targeted by shortcuts and focus restoration. */
	inputRef: React.RefObject<HTMLInputElement | null>;
	/** Whether the picker opens as a sheet, for narrow screens. */
	sheet: boolean;
	/** The product's icon for its collection. A table, if it has none. */
	collectionIcon?: string;
}

/** Pairs the active target picker with its own restored query. */
export function TargetField(props: TargetFieldProps) {
	const {
		target,
		text,
		scope,
		onTextChange,
		onTargetChange,
		onCarry,
		onEnterResults,
		inputRef,
		sheet,
		collectionIcon,
	} = props;

	const [anchorEl, setAnchorEl] = React.useState<Element | null>(null);
	// Closing puts focus back on the picker. After a choice, it goes to the field.
	const focusFieldNext = React.useRef(false);
	const sheetTitleId = React.useId();

	const covers: Record<Target, string> = {
		clashes: `IDs and element names in ${scope}`,
		places: "Names in the model tree",
		project: `Places, clashes and documents in ${projectName}`,
	};
	const labels: Record<Target, string> = {
		clashes: `Search clashes in ${scope}`,
		places: "Search places",
		project: `Search ${projectName}`,
	};
	const placeholders: Record<Target, string> = {
		clashes: "Search ID or element…",
		places: "Search places by name…",
		project: "Search places, clashes and documents…",
	};
	const shortcut = target === "project" ? projectShortcut : findShortcut;

	const close = () => setAnchorEl(null);
	const choose = (action: () => void) => {
		focusFieldNext.current = true;
		action();
		close();
	};
	const handleExited = () => {
		if (!focusFieldNext.current) return;
		focusFieldNext.current = false;
		inputRef.current?.focus();
	};

	const items = [
		...targetOrder.map((value) => (
			<MenuItem
				key={value}
				role="menuitemradio"
				aria-checked={value === target}
				selected={value === target}
				onClick={() => choose(() => onTargetChange(value))}
				className={styles.pickerItem}
			>
				<TargetIcon target={value} collectionIcon={collectionIcon} />
				<span className={styles.pickerOption}>
					<span>{targetLabels[value]}</span>
					<Typography variant="body-sm" color="textSecondary" render={<span />}>
						{covers[value]}
					</Typography>
				</span>
			</MenuItem>
		)),
		onCarry && <Divider key="divider" role="separator" />,
		onCarry && (
			<MenuItem key="carry" onClick={() => choose(onCarry)}>
				Search this project for “{text.trim()}”
			</MenuItem>
		),
	];

	return (
		<search aria-label="Contextual search" className={styles.field}>
			<Button
				variant="outlined"
				aria-label={`Search in: ${targetLabels[target]}`}
				aria-haspopup="dialog"
				aria-expanded={Boolean(anchorEl)}
				startIcon={
					<TargetIcon target={target} collectionIcon={collectionIcon} />
				}
				endIcon={<Icon href={svgChevronDown} />}
				onClick={(event) => setAnchorEl(event.currentTarget)}
				className={styles.picker}
			>
				{targetLabels[target]}
			</Button>

			<TextField
				className={styles.query}
				label={
					<span className={appStyles.visuallyHidden}>{labels[target]}</span>
				}
				placeholder={placeholders[target]}
				type="search"
				value={text}
				onChange={(event) => onTextChange(event.target.value)}
				onKeyDown={(event) => {
					// Chromium would empty a search field, and words are only ever
					// cleared on purpose.
					if (event.key === "Escape") event.preventDefault();
					if (!onEnterResults) return;
					if (event.key === "ArrowDown" || event.key === "Enter") {
						event.preventDefault();
						onEnterResults();
					}
				}}
				inputRef={inputRef}
				slotProps={{
					htmlInput: {
						"aria-keyshortcuts": shortcut.aria,
						enterKeyHint: "search",
					},
					input: {
						startAdornment: (
							<InputAdornment position="start">
								<Icon href={svgSearch} />
							</InputAdornment>
						),
						endAdornment: text ? (
							<InputAdornment position="end">
								<IconButton
									label="Clear search"
									size="small"
									onClick={() => {
										onTextChange("");
										inputRef.current?.focus();
									}}
								>
									<Icon href={svgDismiss} />
								</IconButton>
							</InputAdornment>
						) : (
							<InputAdornment position="end" className={filterStyles.shortcut}>
								<Typography variant="body-sm" render={<kbd />} aria-hidden>
									{shortcut.label}
								</Typography>
							</InputAdornment>
						),
					},
				}}
			/>

			{sheet ? (
				<Drawer
					anchor="bottom"
					open={Boolean(anchorEl)}
					onClose={close}
					slotProps={{
						paper: {
							role: "dialog",
							"aria-labelledby": sheetTitleId,
							className: styles.sheet,
						},
						transition: { onExited: handleExited },
					}}
				>
					<div className={styles.sheetTitle}>
						<Typography
							id={sheetTitleId}
							variant="subtitle-md"
							render={<h2 />}
							className={appStyles.heading}
						>
							Search in
						</Typography>
						<Button variant="text" onClick={close}>
							Cancel
						</Button>
					</div>
					<MenuList autoFocusItem aria-labelledby={sheetTitleId}>
						{items}
					</MenuList>
				</Drawer>
			) : (
				// A popover, as the sheet is, so the list isn't outside every landmark.
				<Popover
					open={Boolean(anchorEl)}
					anchorEl={anchorEl}
					onClose={close}
					anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
					transformOrigin={{ vertical: "top", horizontal: "left" }}
					slotProps={{
						paper: { "aria-label": "Search in" },
						transition: { onExited: handleExited },
					}}
				>
					<MenuList autoFocusItem aria-label="Search in">
						{items}
					</MenuList>
				</Popover>
			)}
		</search>
	);
}
