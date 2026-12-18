/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";

import appStyles from "../App.module.css";

/** The value, once it has stopped changing for a moment. */
function useSettled<T>(value: T, delay = 600) {
	const [settled, setSettled] = React.useState(value);
	React.useEffect(() => {
		const timer = setTimeout(() => setSettled(value), delay);
		return () => clearTimeout(timer);
	}, [value, delay]);
	return settled;
}

/**
 * Says a count to screen readers once typing has paused. The count on screen
 * changes with every letter, which would be read out letter by letter.
 */
export function SettledStatus(props: { children: string }) {
	const text = useSettled(props.children);
	return (
		<p role="status" className={appStyles.visuallyHidden}>
			{text}
		</p>
	);
}

/**
 * Up and down move between the rows of a list, which are marked `data-row`.
 * Tab still works, so this is only a faster way.
 */
export function handleRowKeys(
	event: React.KeyboardEvent<HTMLElement>,
	/** Up from the first row, which is the way back to the field. */
	onLeaveStart?: () => void,
) {
	if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
	const rows = [
		...event.currentTarget.querySelectorAll<HTMLElement>("[data-row]"),
	];
	const index = rows.findIndex((row) => row === document.activeElement);
	if (index < 0) return;
	event.preventDefault();
	const next = rows[index + (event.key === "ArrowDown" ? 1 : -1)];
	if (next) next.focus();
	else if (event.key === "ArrowUp") onLeaveStart?.();
}

/** Focuses the first row of a list. Returns whether there was one. */
export function focusFirstRow(container: HTMLElement | null) {
	const row = container?.querySelector<HTMLElement>("[data-row]");
	row?.focus();
	return Boolean(row);
}
