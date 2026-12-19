/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import { svgAISparkleLarge } from "@stratakit/icons/ai-sparkle";
import { svgBrandBentleySystemsLarge } from "@stratakit/icons/brand-bentley-systems";
import { svgChartLineLarge } from "@stratakit/icons/chart-line";
import { svgDownloadLarge } from "@stratakit/icons/download";
import { svgFeedback } from "@stratakit/icons/feedback";
import { svgGridLarge } from "@stratakit/icons/grid";
import { svgHelpLarge } from "@stratakit/icons/help";
import { svgHomeLarge } from "@stratakit/icons/home";
import { svgListLarge } from "@stratakit/icons/list";
import { svgMoreVertical } from "@stratakit/icons/more-vertical";
import { svgNotificationsLarge } from "@stratakit/icons/notifications";
import { svgPortalConnectLarge } from "@stratakit/icons/portal-connect";
import { svgSettingsLarge } from "@stratakit/icons/settings";
import { svgSubscriptionsLarge } from "@stratakit/icons/subscriptions";
import { svgSupportLarge } from "@stratakit/icons/support";
import { svgUsersLarge } from "@stratakit/icons/users";
import { Icon } from "@stratakit/mui";

import styles from "./shell.module.css";

const destinations = [
	["Home", svgHomeLarge],
	["Subscriptions", svgSubscriptionsLarge],
	["Users", svgUsersLarge],
	["Products", svgGridLarge],
	["Data agreements", svgListLarge],
	["Account", svgSettingsLarge],
	["AI access", svgAISparkleLarge],
	["Downloads", svgDownloadLarge],
	["Analytics", svgChartLineLarge],
	["CONNECT", svgPortalConnectLarge],
] as const;

const utilities = [
	["Internal support", svgSupportLarge],
	["Support", svgHelpLarge],
	["Notifications", svgNotificationsLarge],
] as const;

const storageKey = "playground-nav-expanded";

interface ShellProps {
	children: React.ReactNode;
}

/** Admin platform bar and header around a full-window workspace. */
export function Shell(props: ShellProps) {
	const { children } = props;
	const [expanded, setExpanded] = React.useState(() => {
		const stored = localStorage.getItem(storageKey);
		if (stored) return stored === "true";
		return !matchMedia("(width < 60rem)").matches;
	});
	const toggle = () => {
		localStorage.setItem(storageKey, String(!expanded));
		setExpanded(!expanded);
	};
	return (
		<div className={styles.shell}>
			<div className={styles.rail} data-expanded={expanded}>
				<nav id="platform-nav" className={styles.bar} aria-label="Platform">
					<div className={styles.brand}>
						<Icon href={svgBrandBentleySystemsLarge} size="large" />
					</div>
					<NavItems items={destinations} expanded={expanded} />
					<div className={styles.spacer} />
					<NavItems items={utilities} expanded={expanded} tray />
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
					aria-controls="platform-nav"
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
					<strong>Bentley Systems Inc - Admin</strong>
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

interface NavItemsProps {
	items: ReadonlyArray<readonly [string, string]>;
	/** Collapsed items show only the icon, with the label as a tooltip. */
	expanded: boolean;
	/** Bottom group, separated from the destinations above. */
	tray?: boolean;
}

function NavItems(props: NavItemsProps) {
	const { items, expanded, tray } = props;
	return (
		<ul className={tray ? `${styles.items} ${styles.tray}` : styles.items}>
			{items.map(([label, icon]) => (
				<li key={label}>
					<a
						href="#/collections"
						className={styles.item}
						title={expanded ? undefined : label}
					>
						<Icon href={icon} size="large" />
						<span>{label}</span>
					</a>
				</li>
			))}
		</ul>
	);
}
