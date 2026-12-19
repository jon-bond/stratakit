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
import IconButton from "@mui/material/IconButton";
import Popover from "@mui/material/Popover";
import { svgDismiss } from "@stratakit/icons/dismiss";
import { Icon } from "@stratakit/mui";
import { PopoverCloseContext, PopoverCountContext } from "./ApplyScope.tsx";
import { getChosen } from "./useCollectionFilters.ts";

import type { PopoverActions } from "@mui/material/Popover";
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
	const actionsRef = React.useRef<PopoverActions>(null);
	// It is placed as it opens, when some controls haven't drawn all of
	// themselves. Placing it again as it grows keeps its edge under the button.
	const observeSize = React.useCallback((content: HTMLDivElement) => {
		const observer = new ResizeObserver(() =>
			actionsRef.current?.updatePosition(),
		);
		observer.observe(content);
		return () => observer.disconnect();
	}, []);
	return (
		<Popover
			action={actionsRef}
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
						ref={observeSize}
						className={
							flush
								? `${styles.popover} ${styles.popoverFlush}`
								: styles.popover
						}
					>
						{/* Tabs bring a close button of their own, in their row. */}
						{!flush && (
							<IconButton
								label="Close"
								size="small"
								onClick={onClose}
								className={styles.popoverClose}
							>
								<Icon href={svgDismiss} />
							</IconButton>
						)}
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
