/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/

import * as React from "react";
import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormLabel from "@mui/material/FormLabel";
import Popover from "@mui/material/Popover";
import { PopoverCloseContext, PopoverCountContext } from "./ApplyScope.tsx";
import { getChosen } from "./useCollectionFilters.ts";

import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

/** Whether a control takes focus as it appears. Off where something else should keep it. */
export const FieldAutoFocusContext = React.createContext(true);

interface FilterPopoverProps {
	open: boolean;
	anchorEl: Element | null;
	onClose: () => void;
	/** Runs once the popover is gone, after it has tried to restore focus. */
	onClosed?: () => void;
	align?: "left" | "right";
	/** Whether the content runs to the edges, such as tabs. */
	flush?: boolean;
	/** The result count, repeated here for screen readers. */
	countText: string;
	children: React.ReactNode;
	"aria-label"?: string;
	"aria-labelledby"?: string;
}

/** Changes apply at once, so closing it any way at all keeps them. */
export function FilterPopover(props: FilterPopoverProps) {
	const {
		open,
		anchorEl,
		onClose,
		onClosed,
		align = "left",
		flush = false,
		countText,
		children,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
	} = props;
	// A draft has a count of its own, which replaces the page count.
	const [draftText, setDraftText] = React.useState<string>();
	return (
		<Popover
			open={open}
			anchorEl={anchorEl}
			onClose={onClose}
			anchorOrigin={{ vertical: "bottom", horizontal: align }}
			transformOrigin={{ vertical: "top", horizontal: align }}
			slotProps={{
				paper: {
					"aria-label": ariaLabel,
					"aria-labelledby": ariaLabelledby,
				},
				transition: { onExited: onClosed },
			}}
		>
			<PopoverCloseContext.Provider value={onClose}>
				<PopoverCountContext.Provider value={setDraftText}>
					<div
						className={
							flush
								? `${styles.popover} ${styles.popoverFlush}`
								: styles.popover
						}
					>
						{children}
					</div>
				</PopoverCountContext.Provider>
			</PopoverCloseContext.Provider>
			{/* The page behind is hidden from screen readers while this is open, and
			    so is the visible count. */}
			<p
				role="status"
				className={`${appStyles.visuallyHidden} ${styles.popoverStatus}`}
			>
				{draftText ?? countText}
			</p>
		</Popover>
	);
}

interface FieldChecklistProps<T> {
	field: FilterField<T>;
	filters: CollectionFilters<T>;
}

export function FieldChecklist<T>(props: FieldChecklistProps<T>) {
	const { field, filters } = props;
	const chosen = getChosen(filters.conditions, field.id);
	return (
		<FormControl render={<fieldset />}>
			<FormLabel render={<legend />}>{field.label}</FormLabel>
			<FormGroup>
				{field.values.map((value) => (
					<FormControlLabel
						key={value}
						label={value}
						control={
							<Checkbox
								checked={chosen.includes(value)}
								onChange={() =>
									filters.toggleValue({ fieldId: field.id, value })
								}
							/>
						}
					/>
				))}
			</FormGroup>
		</FormControl>
	);
}
