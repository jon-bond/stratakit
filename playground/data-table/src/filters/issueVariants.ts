/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/

/**
 * The B choices of the Choices page. Every default is the A choice, which the
 * Filter bar page uses, so leaving this out gives the Filter bar page.
 */
export interface IssueVariants {
	/** Whether column headers have a filter button. Default true. */
	columnFilters?: boolean;
	/** How a status is chosen. Default "checklist". */
	status?: "checklist" | "dropdown";
	/** How an assignee is found. Default "autocomplete". */
	assignee?: "autocomplete" | "list";
	/** Whether changes wait for an Apply button. Default false. */
	apply?: boolean;
	/** Whether each chosen value has its own chip. Default false. */
	chipPerValue?: boolean;
	/** How dates are chosen. Default "presets". */
	date?: "presets" | "range";
	/** How high priority is chosen. Default "tri-state". */
	priority?: "tri-state" | "checkbox";
	/** Whether no matches replaces the table. Default false. */
	emptyReplacesTable?: boolean;
	/**
	 * Whether the table stops at `fixedTableRows` and scrolls inside, grows, or
	 * grows with its headers stuck to the top of the window. Default "fixed".
	 */
	tableHeight?: "fixed" | "grows" | "page";
}

/** Past this many rows, a "fixed" table scrolls inside. */
export const fixedTableRows = 10;
