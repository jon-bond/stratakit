/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { Root } from "@stratakit/mui";
import { createRoot } from "react-dom/client";
import App, { subscribeToHash } from "./App.tsx";
import { IssueTracker } from "./collections/IssueTracker.tsx";
import { readSetting, writeSetting } from "./storage.ts";

import styles from "./App.module.css";

const storageKey = "playground-color-scheme";
const darkMode = matchMedia("(prefers-color-scheme: dark)");

function systemScheme(): "light" | "dark" {
	return darkMode.matches ? "dark" : "light";
}

function subscribeToScheme(callback: () => void) {
	darkMode.addEventListener("change", callback);
	return () => darkMode.removeEventListener("change", callback);
}

function readOverride(): "light" | "dark" | null {
	const stored = readSetting(storageKey);
	return stored === "light" || stored === "dark" ? stored : null;
}

/** Follow the system until the user chooses the opposite theme. */
function Playground() {
	const system = React.useSyncExternalStore(subscribeToScheme, systemScheme);
	const [override, setOverride] = React.useState(readOverride);
	const colorScheme = override ?? system;

	React.useEffect(() => {
		const sync = (event: StorageEvent) => {
			if (event.key === storageKey || event.key === null)
				setOverride(readOverride());
		};
		window.addEventListener("storage", sync);
		return () => window.removeEventListener("storage", sync);
	}, []);

	const standalone = React.useSyncExternalStore(
		subscribeToHash,
		() => location.hash === "#/collections",
	);
	return (
		<Root colorScheme={standalone ? "dark" : colorScheme}>
			<a
				className={styles.skipLink}
				href="#main"
				onClick={(event) => {
					// The hash identifies the prototype, so leave it intact.
					event.preventDefault();
					const main = document.getElementById("main");
					main?.focus({ preventScroll: true });
					main?.scrollIntoView();
				}}
			>
				Skip to main content
			</a>
			{standalone ? (
				<IssueTracker />
			) : (
				<App
					colorScheme={colorScheme}
					onColorSchemeChange={(next) => {
						const choice = next === system ? null : next;
						setOverride(choice);
						writeSetting(storageKey, choice);
					}}
				/>
			)}
		</Root>
	);
}

const root = document.getElementById("root");
if (!root) throw new Error("#root element not found");

createRoot(root).render(
	<React.StrictMode>
		<Playground />
	</React.StrictMode>,
);
