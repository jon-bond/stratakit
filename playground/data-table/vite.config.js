/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { readFile } from "node:fs/promises";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Serves the playground index, which is outside this project, so the back link works locally.
 * Fills in its `%VITE_*%` placeholders the way Vite does for this project's own `index.html`.
 */
const playgroundIndex = {
	name: "playground-index",
	apply: "serve",
	configureServer(server) {
		server.middlewares.use("/playground", async (_request, response, next) => {
			try {
				const html = await readFile(
					new URL("../index.html", import.meta.url),
					"utf8",
				);
				response.setHeader("Content-Type", "text/html");
				response.end(
					// Keep prototype links on this checkout when Vite uses another port.
					html
						.replaceAll('href="http://localhost:5199/', 'href="/')
						.replace(
							/%(VITE_\w+)%/g,
							(placeholder, key) => server.config.env[key] ?? placeholder,
						),
				);
			} catch (error) {
				next(error);
			}
		});
	},
};

export default defineConfig({
	// GitHub Pages serves the build from `/stratakit/data-table/`, not the domain root.
	base: "./",
	build: {
		// StrataKit icons must stay as files; `Icon` can't use inlined SVGs.
		assetsInlineLimit: (filePath) => !filePath.endsWith(".svg"),
	},
	plugins: [react(), playgroundIndex],
	server: { port: 5199, strictPort: true },
});
