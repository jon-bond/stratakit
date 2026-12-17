/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Button from "@mui/material/Button";
import { svgArrowLeft } from "@stratakit/icons/arrow-left";
import { svgFilterLarge } from "@stratakit/icons/filter";
import { svgSearchLarge } from "@stratakit/icons/search";
import { svgTableLarge } from "@stratakit/icons/table";
import { Icon } from "@stratakit/mui";
import { AskPage } from "./filters/AskPage.tsx";
import { FilterChoicesPage } from "./filters/ChoicesPage.tsx";
import { DiscoveryPage } from "./filters/DiscoveryPage.tsx";
import { FilterBarPage } from "./filters/IssueBarPage.tsx";
import { LayoutsPage } from "./filters/PrototypePages.tsx";
import {
	FullTablePage,
	IndentPage,
	SelectionPage,
	SortingPage,
	StartPage,
} from "./pages.tsx";
import { SearchChoicesPage, SearchDialogPage } from "./search/SearchPages.tsx";

import styles from "./App.module.css";

interface Section {
	label: string;
	icon: string;
	/** The bottom bar opens the first page. */
	pages: { hash: string; label: string; Page: React.ComponentType }[];
}

/** Each section has a card on the playground index, with the same name. */
const sections: Section[] = [
	{
		label: "Data tables",
		icon: svgTableLarge,
		pages: [
			{ hash: "#/", label: "Start", Page: StartPage },
			{ hash: "#/sorting", label: "Sorting", Page: SortingPage },
			{ hash: "#/selection", label: "Selection", Page: SelectionPage },
			{ hash: "#/indent", label: "Indent", Page: IndentPage },
			{ hash: "#/table", label: "Full table", Page: FullTablePage },
		],
	},
	{
		label: "Filters",
		icon: svgFilterLarge,
		pages: [
			{ hash: "#/filters", label: "Discovery", Page: DiscoveryPage },
			{ hash: "#/filters/bar", label: "Filter bar", Page: FilterBarPage },
			{
				hash: "#/filters/layouts",
				label: "Cards and list",
				Page: LayoutsPage,
			},
			{ hash: "#/filters/choices", label: "Choices", Page: FilterChoicesPage },
			{ hash: "#/filters/ask", label: "Ask for filters", Page: AskPage },
		],
	},
	{
		label: "Search",
		icon: svgSearchLarge,
		pages: [
			{ hash: "#/search", label: "Search dialog", Page: SearchDialogPage },
			{ hash: "#/search/choices", label: "Choices", Page: SearchChoicesPage },
		],
	},
];

const routes = sections.flatMap((section) =>
	section.pages.map((page) => ({ section, page })),
);

/** The hosted index is one folder up. Locally, the dev server serves it (see `vite.config.js`). */
const playgroundHref = import.meta.env.DEV ? "/playground" : "../";

export default function App() {
	const hash = React.useSyncExternalStore(subscribeToHash, () => location.hash);
	const { section, page } =
		routes.find((route) => route.page.hash === hash) ?? routes[0];
	const mainRef = React.useRef<HTMLElement>(null);

	React.useEffect(() => {
		document.title = `${page.label} – ${section.label} – Playground`;
	}, [page, section]);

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
			<header className={styles.topBar}>
				<Button
					variant="text"
					startIcon={<Icon href={svgArrowLeft} />}
					render={<a href={playgroundHref} />}
					nativeButton={false}
				>
					All prototypes
				</Button>
				<SectionNav section={section} current={page.hash} />
			</header>
			<main ref={mainRef} tabIndex={-1} className={styles.page}>
				<page.Page key={page.hash} />
			</main>
			<nav aria-label="Prototypes" className={styles.nav}>
				<BottomNavigation value={section.label}>
					{sections.map(({ label, icon, pages }) => (
						<BottomNavigationAction
							key={label}
							value={label}
							label={label}
							icon={<Icon href={icon} size="large" />}
							render={<a href={pages[0].hash} />}
							nativeButton={false}
						/>
					))}
				</BottomNavigation>
			</nav>
		</>
	);
}

/** Links, not tabs: each one is a page with its own address. */
function SectionNav(props: { section: Section; current: string }) {
	const { section, current } = props;
	return (
		<nav aria-label={`${section.label} pages`} className={styles.sectionNav}>
			{section.pages.map(({ hash, label }) => (
				<Button
					key={hash}
					variant={hash === current ? "outlined" : "text"}
					render={
						<a
							href={hash}
							aria-current={hash === current ? "page" : undefined}
						/>
					}
					nativeButton={false}
				>
					{label}
				</Button>
			))}
		</nav>
	);
}

function subscribeToHash(callback: () => void) {
	window.addEventListener("hashchange", callback);
	return () => window.removeEventListener("hashchange", callback);
}
