/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	// GitHub Pages serves the build from `/stratakit/data-table/`, not the domain root.
	base: "./",
	build: {
		// StrataKit icons must stay as files; `Icon` can't use inlined SVGs.
		assetsInlineLimit: (filePath) => !filePath.endsWith(".svg"),
	},
	plugins: [react()],
	server: { port: 5199, strictPort: true },
});
