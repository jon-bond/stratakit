/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// The model tree. Words narrow it to the places they name, and picking a place
// changes where the table looks and nothing else.
import * as React from "react";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Typography from "@mui/material/Typography";
import { svgChevronDown } from "@stratakit/icons/chevron-down";
import { svgChevronRight } from "@stratakit/icons/chevron-right";
import { Icon } from "@stratakit/mui";
import { countOf } from "../search/rows.tsx";
import { countInPlace, findPlaces, getDepth } from "./model.ts";
import { handleRowKeys, SettledStatus, TargetIcon } from "./shared.tsx";

import type { CollectionState } from "./model.ts";

import appStyles from "../App.module.css";
import styles from "./contextual.module.css";

interface PlaceTreeProps {
	/** What was typed for places. */
	words: string;
	/** Applied place, search and conditions used for comparison. */
	current: CollectionState;
	/** Changes the place while preserving search and conditions. */
	onPick: (path: string) => void;
	/** How many results the project has for the words. */
	projectCount: number;
	/** Copies the local query into project search on explicit request. */
	onCarry: () => void;
	/** Up from the first place goes back to the field. */
	onLeaveStart: () => void;
	/** Whether the list hides behind its title, for narrow screens. */
	collapsible: boolean;
	/** Whether the mobile list is open, including after a search edit. */
	expanded: boolean;
	/** Records an explicit expand or collapse action. */
	onExpandedChange: (open: boolean) => void;
	/** Focus destination when the list is collapsed. */
	toggleRef: React.Ref<HTMLButtonElement>;
	/** List used for keyboard navigation and focus restoration. */
	listRef: React.Ref<HTMLUListElement>;
}

/** Lists matching places and shows how many clashes each would contain. */
export function PlaceTree(props: PlaceTreeProps) {
	const {
		words,
		current,
		onPick,
		projectCount,
		onCarry,
		onLeaveStart,
		collapsible,
		expanded,
		onExpandedChange,
		toggleRef,
		listRef,
	} = props;

	const titleId = React.useId();
	const listId = React.useId();

	const found = findPlaces(words);
	const isNarrowed =
		current.search.trim() !== "" || Object.keys(current.conditions).length > 0;
	const isShown = !collapsible || expanded;
	const countText = words
		? `${found.length ? countOf(found.length, "place matches", "places match") : "No places match"} “${words}”`
		: countOf(found.length, "place", "places");

	return (
		<div className={styles.tree}>
			<div className={styles.sectionBar}>
				{collapsible ? (
					<Button
						variant="text"
						id={titleId}
						aria-expanded={isShown}
						aria-controls={isShown ? listId : undefined}
						startIcon={
							<Icon href={isShown ? svgChevronDown : svgChevronRight} />
						}
						ref={toggleRef}
						onClick={() => onExpandedChange(!expanded)}
						className={styles.treeToggle}
					>
						<span className={styles.iconTitle}>
							<TargetIcon target="places" />
							Places: {current.scope}
						</span>
					</Button>
				) : (
					<Typography
						id={titleId}
						variant="subtitle-md"
						render={<h2 />}
						className={`${appStyles.heading} ${styles.iconTitle}`}
					>
						<TargetIcon target="places" />
						Places
					</Typography>
				)}
			</div>
			<SettledStatus>{countText}</SettledStatus>

			{isShown && (
				<>
					{words !== "" && (
						<Typography
							variant="body-sm"
							color="textSecondary"
							data-count="places"
						>
							{countText}
						</Typography>
					)}
					<List
						ref={listRef}
						id={listId}
						aria-labelledby={titleId}
						className={styles.treeList}
						onKeyDown={(event) => handleRowKeys(event, onLeaveStart)}
					>
						{found.map((place) => {
							const { matching, total } = countInPlace(place.path, current);
							const isCurrent = place.path === current.scope;
							return (
								<ListItem key={place.path} disablePadding>
									<ListItemButton
										data-row
										selected={isCurrent}
										aria-current={isCurrent ? "true" : undefined}
										onClick={() => onPick(place.path)}
										className={styles.place}
										// Narrowed, the places are a flat list with their parents named.
										style={
											{
												"--depth": words ? 0 : getDepth(place),
											} as React.CSSProperties
										}
									>
										<span className={styles.placeName}>
											{place.name}
											{words && place.where && (
												<Typography
													variant="body-sm"
													color="textSecondary"
													render={<span />}
												>
													<span className={appStyles.visuallyHidden}>
														{" in "}
													</span>
													{place.where}
												</Typography>
											)}
										</span>
										<Typography
											variant="body-sm"
											color="textSecondary"
											render={<span />}
											className={styles.placeCount}
										>
											<span className={appStyles.visuallyHidden}>, </span>
											{isNarrowed ? `${matching} of ${total}` : total}
											<span className={appStyles.visuallyHidden}>
												{" "}
												{isNarrowed && "clashes match"}
												{!isNarrowed && (total === 1 ? "clash" : "clashes")}
											</span>
										</Typography>
									</ListItemButton>
								</ListItem>
							);
						})}
					</List>
					{found.length === 0 && (
						<div className={styles.treeEmpty}>
							<Typography>No places are named “{words}”.</Typography>
							{projectCount > 0 && (
								<Button onClick={onCarry}>
									Search this project ·{" "}
									{countOf(projectCount, "result", "results")}
								</Button>
							)}
						</div>
					)}
				</>
			)}
		</div>
	);
}
