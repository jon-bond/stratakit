/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import { svgBrandBentleySystemsLarge } from "@stratakit/icons/brand-bentley-systems";
import { svgChartLineLarge } from "@stratakit/icons/chart-line";
import { svgDocumentLarge } from "@stratakit/icons/document";
import { svgFeedback } from "@stratakit/icons/feedback";
import { svgHelpLarge } from "@stratakit/icons/help";
import { svgHomeLarge } from "@stratakit/icons/home";
import { svgIssueLarge } from "@stratakit/icons/issue";
import { svgModelLarge } from "@stratakit/icons/model";
import { svgMoreVertical } from "@stratakit/icons/more-vertical";
import { svgNotificationsLarge } from "@stratakit/icons/notifications";
import { svgProjectLarge } from "@stratakit/icons/project";
import { svgSettingsLarge } from "@stratakit/icons/settings";
import { svgSupportLarge } from "@stratakit/icons/support";
import { Icon } from "@stratakit/mui";
import { readSetting, writeSetting } from "../storage.ts";

import styles from "./shell.module.css";

const destinations = [
	["All projects", svgProjectLarge],
	["Overview", svgHomeLarge],
	["Models", svgModelLarge],
	["Documents", svgDocumentLarge],
	["Issue tracker", svgIssueLarge],
	["Reports", svgChartLineLarge],
	["Project settings", svgSettingsLarge],
] as const;

const utilities = [
	["Contact IT", svgSupportLarge],
	["Help centre", svgHelpLarge],
	["Notifications", svgNotificationsLarge],
] as const;

const storageKey = "playground-nav-expanded";

interface ShellProps {
	children: React.ReactNode;
	onIssues: () => void;
}

/** Project navigation and header around a full-window workspace. */
export function Shell(props: ShellProps) {
	const { children, onIssues } = props;
	const [expanded, setExpanded] = React.useState(() => {
		const stored = readSetting(storageKey);
		if (stored === "true" || stored === "false") return stored === "true";
		return !matchMedia("(width < 60rem)").matches;
	});
	const toggle = () => {
		writeSetting(storageKey, String(!expanded));
		setExpanded(!expanded);
	};
	return (
		<div className={styles.shell}>
			<div className={styles.rail} data-expanded={expanded}>
				<nav id="project-nav" className={styles.bar} aria-label="Project">
					<div className={styles.brand}>
						<Icon href={svgBrandBentleySystemsLarge} size="large" />
					</div>
					<ul className={styles.items}>
						{destinations.map(([label, icon]) => (
							<li key={label}>
								{label === "Issue tracker" ? (
									<a
										href="#/collections"
										aria-current="page"
										className={styles.item}
										title={expanded ? undefined : label}
										onClick={onIssues}
									>
										<Icon href={icon} size="large" />
										<span>{label}</span>
									</a>
								) : (
									<NavItem label={label} icon={icon} expanded={expanded} />
								)}
							</li>
						))}
					</ul>
					<div className={styles.spacer} />
					<ul className={`${styles.items} ${styles.tray}`}>
						{utilities.map(([label, icon]) => (
							<li key={label}>
								<NavItem label={label} icon={icon} expanded={expanded} />
							</li>
						))}
					</ul>
					<div
						className={styles.account}
						title={expanded ? undefined : "Jordan Lee"}
					>
						<Avatar className={styles.avatar}>JL</Avatar>
						<div className={styles.who}>
							<strong>Jordan Lee</strong>
							<span>jordan.lee@example.com</span>
						</div>
					</div>
				</nav>
				<button
					type="button"
					className={styles.toggle}
					aria-label={expanded ? "Collapse navigation" : "Expand navigation"}
					aria-expanded={expanded}
					aria-controls="project-nav"
					onClick={toggle}
				>
					<svg width="12" height="12" fill="none" aria-hidden="true">
						<path
							fill="currentColor"
							d="M5.405 2.845a.75.75 0 1 0-1.06 1.06L6.439 6 4.345 8.095a.75.75 0 0 0 1.06 1.06L8.03 6.53a.75.75 0 0 0 0-1.06L5.405 2.845Z"
						/>
					</svg>
				</button>
			</div>
			<div className={styles.content}>
				<header className={styles.header}>
					<strong>Bentley Systems Inc</strong>
					<div className={styles.spacer} />
					<Button
						variant="outlined"
						size="small"
						startIcon={<Icon href={svgFeedback} />}
					>
						Tell us what you think
					</Button>
					<IconButton label="More" size="small">
						<Icon href={svgMoreVertical} />
					</IconButton>
				</header>
				{children}
			</div>
		</div>
	);
}

/** Other project destinations are visual context in this single-page prototype. */
function NavItem({
	label,
	icon,
	expanded,
}: {
	label: string;
	icon: string;
	expanded: boolean;
}) {
	return (
		<div className={styles.item} title={expanded ? undefined : label}>
			<Icon href={icon} size="large" />
			<span>{label}</span>
		</div>
	);
}
