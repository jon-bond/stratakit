/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { Root } from "@stratakit/mui";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";

const storageKey = "playground-color-scheme";

/** Starts from the system setting, then remembers the toggle in the top bar. */
function Playground() {
	const [colorScheme, setColorScheme] = React.useState<"light" | "dark">(() => {
		const stored = localStorage.getItem(storageKey);
		if (stored === "light" || stored === "dark") return stored;
		return matchMedia("(prefers-color-scheme: dark)").matches
			? "dark"
			: "light";
	});

	return (
		<Root colorScheme={colorScheme}>
			<App
				colorScheme={colorScheme}
				onColorSchemeChange={(next) => {
					localStorage.setItem(storageKey, next);
					setColorScheme(next);
				}}
			/>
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
