/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import TableContainer from "@mui/material/TableContainer";

interface TableScrollerProps {
	labelledBy: string;
	className?: string;
	children: React.ReactNode;
}

/** Give overflowing tables a named keyboard stop for native scrolling. */
export function TableScroller(props: TableScrollerProps) {
	const { labelledBy, className, children } = props;
	const { containerRef, scrollProps } = useTableScroll(labelledBy);
	return (
		<TableContainer ref={containerRef} className={className} {...scrollProps}>
			{children}
		</TableContainer>
	);
}

/** Recheck horizontal overflow when the viewport, columns or rows change. */
export function useTableScroll(labelledBy: string, vertical = false) {
	const containerRef = React.useRef<HTMLDivElement>(null);
	const [fits, setFits] = React.useState(true);
	React.useLayoutEffect(() => {
		const container = containerRef.current;
		const table = container?.querySelector("table");
		if (!container || !table) return;
		const measure = () => setFits(table.offsetWidth <= container.clientWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(container);
		observer.observe(table);
		return () => observer.disconnect();
	}, []);
	return {
		containerRef,
		fitsWidth: fits,
		// Avoid adding a tab stop or a landmark for every table that fits.
		scrollProps:
			vertical || !fits
				? { role: "group", "aria-labelledby": labelledBy, tabIndex: 0 }
				: undefined,
	};
}
