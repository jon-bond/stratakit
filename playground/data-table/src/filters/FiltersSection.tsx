/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import Button from "@mui/material/Button";
import { DiscoveryPage } from "./DiscoveryPage.tsx";
import { FilterBarPage, LayoutsPage } from "./PrototypePages.tsx";

import styles from "./filters.module.css";

const links = [
	{ hash: "#/filters", label: "Discovery" },
	{ hash: "#/filters/bar", label: "Filter bar" },
	{ hash: "#/filters/layouts", label: "Cards and list" },
];

/** Links, not tabs: each one is a page with its own address. */
function SectionNav(props: { current: string }) {
	const { current } = props;
	return (
		<nav aria-label="Filters" className={styles.sectionNav}>
			{links.map(({ hash, label }) => (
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

function Discovery() {
	return (
		<>
			<SectionNav current="#/filters" />
			<DiscoveryPage />
		</>
	);
}

function FilterBar() {
	return (
		<>
			<SectionNav current="#/filters/bar" />
			<FilterBarPage />
		</>
	);
}

function Layouts() {
	return (
		<>
			<SectionNav current="#/filters/layouts" />
			<LayoutsPage />
		</>
	);
}

/** Entries for the app's list of pages. All three share one item in the bottom bar. */
export const filterRoutes = [
	{ hash: "#/filters", label: "Filters: Discovery", Page: Discovery },
	{ hash: "#/filters/bar", label: "Filters: Filter bar", Page: FilterBar },
	{
		hash: "#/filters/layouts",
		label: "Filters: Cards and list",
		Page: Layouts,
	},
].map((route) => ({ ...route, navHash: "#/filters" }));
