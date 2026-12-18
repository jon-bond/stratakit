/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Uses the StrataKit repo's own Playwright and axe, so this folder adds no test packages.
import { defineConfig } from "@playwright/test";

/** Set `TEST_PORT` to test two checkouts at once: each needs its own server. */
const port = Number(process.env.TEST_PORT ?? 5199);

export default defineConfig({
	testDir: "./tests",
	outputDir: "./node_modules/.tmp/test-results",
	use: {
		baseURL: `http://localhost:${port}`,
		viewport: { width: 1380, height: 720 },
	},
	webServer: {
		// A second server for the same folder needs `--bypass-lock`.
		command: `node_modules/.bin/vite --port ${port}${process.env.TEST_PORT ? " --bypass-lock" : ""}`,
		url: `http://localhost:${port}`,
		reuseExistingServer: true,
		// Keeps the Rebind widget out of tests: an empty token beats `.env.local`, and the widget disables itself.
		// Only when Playwright starts the server: a running `pnpm dev` is reused with its own token.
		env: { VITE_REBIND_SHARE_TOKEN: "" },
	},
});
