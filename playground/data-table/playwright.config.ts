/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Uses the StrataKit repo's own Playwright and axe, so this folder adds no test packages.
import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./tests",
	outputDir: "./node_modules/.tmp/test-results",
	use: {
		baseURL: "http://localhost:5199",
		viewport: { width: 1380, height: 720 },
	},
	webServer: {
		command: "node_modules/.bin/vite",
		url: "http://localhost:5199",
		reuseExistingServer: true,
		// Keeps the Rebind widget out of tests: an empty token beats `.env.local`, and the widget disables itself.
		// Only when Playwright starts the server: a running `pnpm dev` is reused with its own token.
		env: { VITE_REBIND_SHARE_TOKEN: "" },
	},
});
