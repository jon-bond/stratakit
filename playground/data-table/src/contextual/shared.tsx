/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { svgHierarchyTree } from "@stratakit/icons/hierarchy-tree";
import { svgProject } from "@stratakit/icons/project";
import { svgTable } from "@stratakit/icons/table";
import { Icon } from "@stratakit/mui";

import type { Target } from "./model.ts";

import appStyles from "../App.module.css";

interface TargetIconProps {
	target: Target;
	/**
	 * The product's icon for what its collection holds. The tree and the project
	 * are the same in every product, and the collection is not.
	 */
	collectionIcon?: string;
}

/**
 * The picture for a target, the same in the picker and on the title of the
 * section it searches. Always beside the name, so it says nothing of its own.
 */
export function TargetIcon(props: TargetIconProps) {
	const { target, collectionIcon = svgTable } = props;
	const icons: Record<Target, string> = {
		clashes: collectionIcon,
		places: svgHierarchyTree,
		project: svgProject,
	};
	return <Icon href={icons[target]} />;
}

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
	const index = rows.indexOf(document.activeElement as HTMLElement);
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
