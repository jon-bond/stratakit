/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The B choice for "when do changes take effect": a popover's controls change
// a draft, and the Apply button copies it to the real filters.
import * as React from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { withToggledValue, withValues } from "./useCollectionFilters.ts";

import type { CollectionFilters, Conditions } from "./useCollectionFilters.ts";

import styles from "./choices.module.css";

/** Lets what is inside a popover close it. Set by `FilterPopover`. */
export const PopoverCloseContext = React.createContext<() => void>(() => {});

/**
 * Replaces the count a popover repeats for screen readers. Set by
 * `FilterPopover`, and used by whatever has a count of its own to give.
 */
export const PopoverCountContext = React.createContext<
	(text: string | undefined) => void
>(() => {});

interface ApplyScopeProps<T> {
	filters: CollectionFilters<T>;
	/** What the records are called in the count, such as "issues". */
	noun: string;
	/** The fields this popover edits. Others keep their conditions. */
	fieldIds: string[];
	/** Draws the controls, which read and write the draft. */
	children: (draft: CollectionFilters<T>) => React.ReactNode;
}

/**
 * Mounts when its popover opens, so each opening starts from the filters that
 * are on, and closing any way but Apply drops the draft.
 */
export function ApplyScope<T>(props: ApplyScopeProps<T>) {
	const { filters, noun, fieldIds, children } = props;
	const close = React.useContext(PopoverCloseContext);
	const setCountText = React.useContext(PopoverCountContext);
	const [conditions, setConditions] = React.useState<Conditions>(
		filters.conditions,
	);

	// What Apply would give, which is not what the page shows yet.
	const draftText = `Would show ${filters.countMatching(conditions)} of ${filters.total} ${noun}. Not applied yet.`;
	React.useEffect(() => {
		setCountText(draftText);
		return () => setCountText(undefined);
	}, [draftText, setCountText]);

	const setValues = (fieldId: string, values: string[]) =>
		setConditions((old) => withValues({ conditions: old, fieldId, values }));

	const draft: CollectionFilters<T> = {
		...filters,
		conditions,
		setValues,
		toggleValue: (opts) =>
			setConditions(withToggledValue({ conditions, ...opts })),
		setConditions,
	};

	return (
		<>
			{children(draft)}
			<div className={styles.apply}>
				{/* Screen readers get the draft count from the popover itself. */}
				<Typography variant="body-sm" color="textSecondary" aria-hidden>
					{draftText} Closing drops your changes.
				</Typography>
				<Button
					onClick={() => {
						filters.setConditions((old) => {
							const next = { ...old };
							for (const id of fieldIds) {
								delete next[id];
								if (conditions[id]) next[id] = conditions[id];
							}
							return next;
						});
						close();
					}}
				>
					Apply
				</Button>
			</div>
		</>
	);
}
