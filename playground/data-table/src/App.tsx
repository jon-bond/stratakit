/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { svgArrowLeft } from "@stratakit/icons/arrow-left";
import { svgArrowRight } from "@stratakit/icons/arrow-right";
import { svgFilterLarge } from "@stratakit/icons/filter";
import { svgFindLarge } from "@stratakit/icons/find";
import { svgMoon } from "@stratakit/icons/moon";
import { svgSearchLarge } from "@stratakit/icons/search";
import { svgSun } from "@stratakit/icons/sun";
import { svgTableLarge } from "@stratakit/icons/table";
import { Icon } from "@stratakit/mui";
import { ContextualSearchPage } from "./contextual/ContextualSearchPage.tsx";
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
	{
		label: "Contextual search",
		icon: svgFindLarge,
		pages: [
			{
				hash: "#/contextual-search",
				label: "Contextual search",
				Page: ContextualSearchPage,
			},
		],
	},
];

const routes = sections.flatMap((section) =>
	section.pages.map((page) => ({ section, page })),
);

/** The hosted index is one folder up. Locally, the dev server serves it (see `vite.config.js`). */
export const playgroundHref = import.meta.env.DEV ? "/playground" : "../";

interface AppProps {
	colorScheme: "light" | "dark";
	onColorSchemeChange: (colorScheme: "light" | "dark") => void;
}

export default function App(props: AppProps) {
	const { colorScheme, onColorSchemeChange } = props;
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
			<header className={styles.topBars}>
				<div className={styles.appBar}>
					<div className={styles.barContent}>
						<nav aria-label="Playground">
							<Button
								variant="text"
								startIcon={<Icon href={svgArrowLeft} />}
								render={<a href={playgroundHref} />}
								nativeButton={false}
							>
								All prototypes
							</Button>
						</nav>
						<IconButton
							label={
								colorScheme === "dark"
									? "Switch to light theme"
									: "Switch to dark theme"
							}
							onClick={() =>
								onColorSchemeChange(colorScheme === "dark" ? "light" : "dark")
							}
						>
							<Icon href={colorScheme === "dark" ? svgSun : svgMoon} />
						</IconButton>
					</div>
				</div>
				<SectionNav section={section} current={page.hash} />
			</header>
			<main id="main" ref={mainRef} tabIndex={-1} className={styles.page}>
				<page.Page key={page.hash} />
				<PageNav section={section} current={page.hash} />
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

/**
 * Looks like tabs, but each one is a link to a page with its own address.
 * So no tab roles: there are no tab panels, and arrow keys shouldn't switch pages.
 */
function SectionNav(props: { section: Section; current: string }) {
	const { section, current } = props;
	return (
		<nav aria-label={`${section.label} pages`} className={styles.sectionNav}>
			<Tabs
				value={current}
				variant="scrollable"
				className={styles.barContent}
				scrollButtons="auto"
				slotProps={{
					list: { role: undefined },
					scroller: { className: styles.sectionNavScroller },
				}}
			>
				{section.pages.map(({ hash, label }) => (
					<Tab
						key={hash}
						value={hash}
						label={label}
						role={undefined}
						aria-selected={undefined}
						tabIndex={0}
						render={
							<a
								href={hash}
								aria-current={hash === current ? "page" : undefined}
							/>
						}
						nativeButton={false}
					/>
				))}
			</Tabs>
		</nav>
	);
}

/** Previous and next pages in the section, as at the end of a docs page. */
function PageNav(props: { section: Section; current: string }) {
	const { section, current } = props;
	const index = section.pages.findIndex(({ hash }) => hash === current);
	const previous = section.pages[index - 1];
	const next = section.pages[index + 1];
	if (!previous && !next) return null;
	return (
		<nav aria-label="Previous and next" className={styles.pageNav}>
			{previous ? (
				<a href={previous.hash} rel="prev" className={styles.pageLink}>
					<Icon href={svgArrowLeft} />
					<span className={styles.pageLinkText}>
						<span className={styles.pageLinkHint}>Previous</span>
						{previous.label}
					</span>
				</a>
			) : null}
			{next ? (
				<a
					href={next.hash}
					rel="next"
					className={`${styles.pageLink} ${styles.pageLinkNext}`}
				>
					<span className={styles.pageLinkText}>
						<span className={styles.pageLinkHint}>Next</span>
						{next.label}
					</span>
					<Icon href={svgArrowRight} />
				</a>
			) : null}
		</nav>
	);
}

export function subscribeToHash(callback: () => void) {
	window.addEventListener("hashchange", callback);
	return () => window.removeEventListener("hashchange", callback);
}
