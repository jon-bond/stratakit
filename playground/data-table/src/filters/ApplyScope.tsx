/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The B choice for "when do changes take effect": a popover's controls change
// a draft, and the Apply button copies it to the real filters.
import * as React from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import type { CollectionFilters, Conditions } from "./useCollectionFilters.ts";

import styles from "./choices.module.css";

/** Lets what is inside a popover close it. Set by `FilterPopover`. */
export const PopoverCloseContext = React.createContext<() => void>(() => {});

interface ApplyScopeProps<T> {
	filters: CollectionFilters<T>;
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
	const { filters, fieldIds, children } = props;
	const close = React.useContext(PopoverCloseContext);
	const [conditions, setConditions] = React.useState<Conditions>(
		filters.conditions,
	);

	const setValues = (fieldId: string, values: string[]) =>
		setConditions((old) => {
			const { [fieldId]: _, ...rest } = old;
			return values.length ? { ...rest, [fieldId]: values } : rest;
		});

	const draft: CollectionFilters<T> = {
		...filters,
		conditions,
		setValues,
		toggleValue: ({ fieldId, value }) => {
			const chosen = conditions[fieldId] ?? [];
			setValues(
				fieldId,
				chosen.includes(value)
					? chosen.filter((other) => other !== value)
					: [...chosen, value],
			);
		},
		setConditions,
	};

	return (
		<>
			{children(draft)}
			<div className={styles.apply}>
				<Typography variant="body-sm" color="textSecondary">
					Changes wait for Apply. Escape drops them.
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
