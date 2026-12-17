/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/

import Checkbox from "@mui/material/Checkbox";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import FormLabel from "@mui/material/FormLabel";
import Popover from "@mui/material/Popover";
import { PopoverCloseContext } from "./ApplyScope.tsx";

import type * as React from "react";
import type { CollectionFilters, FilterField } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

interface FilterPopoverProps {
	open: boolean;
	anchorEl: Element | null;
	onClose: () => void;
	/** Runs once the popover is gone, after it has tried to restore focus. */
	onClosed?: () => void;
	align?: "left" | "right";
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
		countText,
		children,
		"aria-label": ariaLabel,
		"aria-labelledby": ariaLabelledby,
	} = props;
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
				<div className={styles.popover}>{children}</div>
			</PopoverCloseContext.Provider>
			{/* The page behind is hidden from screen readers while this is open, and
			    so is the visible count. */}
			<p role="status" className={appStyles.visuallyHidden}>
				{countText}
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
	const chosen = filters.conditions[field.id] ?? [];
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
