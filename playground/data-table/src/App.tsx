/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import { svgFilterLarge } from "@stratakit/icons/filter";
import { svgHomeLarge } from "@stratakit/icons/home";
import { svgSelectionLarge } from "@stratakit/icons/selection";
import { svgSortingLarge } from "@stratakit/icons/sorting";
import { svgTableLarge } from "@stratakit/icons/table";
import { svgTreeNavigateDownLarge } from "@stratakit/icons/tree-navigate-down";
import { Icon } from "@stratakit/mui";
import { filterRoutes } from "./filters/FiltersSection.tsx";
import {
	FullTablePage,
	IndentPage,
	SelectionPage,
	SortingPage,
	StartPage,
} from "./pages.tsx";

import styles from "./App.module.css";

const pages = [
	{ hash: "#/", label: "Start", icon: svgHomeLarge, Page: StartPage },
	{
		hash: "#/sorting",
		label: "Sorting",
		icon: svgSortingLarge,
		Page: SortingPage,
	},
	{
		hash: "#/selection",
		label: "Selection",
		icon: svgSelectionLarge,
		Page: SelectionPage,
	},
	{
		hash: "#/indent",
		label: "Indent",
		icon: svgTreeNavigateDownLarge,
		Page: IndentPage,
	},
	{
		hash: "#/table",
		label: "Full table",
		icon: svgTableLarge,
		Page: FullTablePage,
	},
];

const navItems = [
	...pages,
	{ hash: "#/filters", label: "Filters", icon: svgFilterLarge },
];

const routes = [
	...pages.map((page) => ({ ...page, navHash: page.hash })),
	...filterRoutes,
];

export default function App() {
	const hash = React.useSyncExternalStore(subscribeToHash, () => location.hash);
	const page = routes.find((candidate) => candidate.hash === hash) ?? routes[0];
	const mainRef = React.useRef<HTMLElement>(null);

	React.useEffect(() => {
		document.title = `${page.label} – Data table playground`;
	}, [page]);

	React.useEffect(() => {
		// Like a page load: start at the top, with focus on the new content.
		const handleChange = () => {
			window.scrollTo(0, 0);
			mainRef.current?.focus({ preventScroll: true });
		};
		return subscribeToHash(handleChange);
	}, []);

	return (
		<>
			<main ref={mainRef} tabIndex={-1} className={styles.page}>
				<page.Page key={page.hash} />
			</main>
			<nav aria-label="Playground pages" className={styles.nav}>
				<BottomNavigation value={page.navHash}>
					{navItems.map(({ hash, label, icon }) => (
						<BottomNavigationAction
							key={hash}
							value={hash}
							label={label}
							icon={<Icon href={icon} size="large" />}
							render={<a href={hash} />}
							nativeButton={false}
						/>
					))}
				</BottomNavigation>
			</nav>
		</>
	);
}

function subscribeToHash(callback: () => void) {
	window.addEventListener("hashchange", callback);
	return () => window.removeEventListener("hashchange", callback);
}
