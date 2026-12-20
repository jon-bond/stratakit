/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import IconButton from "@mui/material/IconButton";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgChevronRight } from "@stratakit/icons/chevron-right";
import { svgPanelCollapseLeft } from "@stratakit/icons/panel-collapse-left";
import { Icon } from "@stratakit/mui";
import { countInPlace, getDepth } from "../contextual/model.ts";
import { handleRowKeys, TargetIcon } from "../contextual/shared.tsx";
import { places } from "../search/project.ts";

import type { CollectionState } from "../contextual/model.ts";
import type { Place } from "../search/project.ts";

import appStyles from "../App.module.css";
import styles from "./locations.module.css";

interface LocationsProps {
	current: CollectionState;
	found: Place[];
	active?: Place;
	onPick: (path: string) => void;
	onClose: () => void;
	onSearch: () => void;
	onActivate: () => void;
}

const root = places[0];
const fullPath = (place: Place) =>
	[place.where, place.name].filter(Boolean).join(" / ");
const branches = places.map((place) => ({
	place,
	parents: places.filter((parent) =>
		fullPath(place).startsWith(`${fullPath(parent)} / `),
	),
	hasChildren: places.some((child) => child.where === fullPath(place)),
}));

/** Location search highlights names. Only picking a row changes the issue scope. */
export function Locations({
	current,
	found,
	active,
	onPick,
	onClose,
	onSearch,
	onActivate,
}: LocationsProps) {
	const [collapsed, setCollapsed] = React.useState<Place[]>([]);
	const reveal = React.useCallback((button: HTMLButtonElement | null) => {
		button?.scrollIntoView({ block: "nearest" });
	}, []);
	const { search, scope, conditions } = current;
	const label =
		search.trim() || Object.keys(conditions).length > 1
			? "Matching issues"
			: conditions.status?.length === 1
				? `${conditions.status[0]} issues`
				: Object.keys(conditions).length
					? "Matching issues"
					: "Issues";

	React.useEffect(() => {
		if (!active) return;
		setCollapsed((previous) =>
			previous.filter(
				(branch) => !fullPath(active).startsWith(`${fullPath(branch)} / `),
			),
		);
	}, [active]);

	return (
		<nav
			id="locations-panel"
			aria-label="Locations"
			className={styles.locations}
			onFocusCapture={onActivate}
			onClickCapture={onActivate}
		>
			<div className={styles.heading}>
				<TargetIcon target="places" />
				<h2>Locations</h2>
				<IconButton
					label="Collapse locations"
					aria-expanded={true}
					aria-controls="locations-panel"
					onClick={onClose}
				>
					<Icon href={svgPanelCollapseLeft} />
				</IconButton>
			</div>
			<div className={styles.labels}>
				<span>Name</span>
				<span>{label}</span>
			</div>
			<div
				className={styles.rows}
				onKeyDown={(event) => handleRowKeys(event, onSearch)}
			>
				{branches.map(({ place, parents, hasChildren }) => {
					if (parents.some((parent) => collapsed.includes(parent))) return null;
					const { name, path } = place;
					const expanded = !collapsed.includes(place);
					const selected = place !== root && path === scope;
					const { matching } = countInPlace(path, current);
					return (
						<div
							key={path}
							className={styles.row}
							data-selected={selected}
							style={{
								paddingInlineStart: `${0.5 + getDepth(place) * 1.25}rem`,
							}}
						>
							{hasChildren && (
								<button
									type="button"
									className={styles.toggle}
									aria-label={`${expanded ? "Collapse" : "Expand"} ${name}`}
									aria-expanded={expanded}
									onClick={() =>
										setCollapsed(
											expanded
												? [...collapsed, place]
												: collapsed.filter((other) => other !== place),
										)
									}
								>
									<Icon href={expanded ? svgChevronDown : svgChevronRight} />
								</button>
							)}
							<button
								type="button"
								data-row
								className={styles.pick}
								ref={place === active ? reveal : undefined}
								aria-current={selected ? "location" : undefined}
								onClick={() => onPick(path)}
							>
								{place.path !== name && (
									<span className={appStyles.visuallyHidden}>
										{path.slice(0, -name.length)}
									</span>
								)}
								{found.includes(place) ? (
									<mark data-active={active === place}>{name}</mark>
								) : (
									name
								)}
								<span className={styles.count}>{matching}</span>
								<span className={appStyles.visuallyHidden}>
									{" "}
									{matching === 1
										? label.toLowerCase().slice(0, -1)
										: label.toLowerCase()}
								</span>
							</button>
						</div>
					);
				})}
			</div>
		</nav>
	);
}
