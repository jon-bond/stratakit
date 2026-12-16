/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";

const isApple = /mac|iphone|ipad/i.test(navigator.platform);

export const findShortcut = isApple
	? { label: "⌘F", aria: "Meta+F" }
	: { label: "Ctrl F", aria: "Control+F" };

/**
 * Sends ⌘F or Ctrl+F to a search field. Pressed again from inside the field, it
 * opens the browser's own Find.
 */
export function useFindShortcut(
	inputRef: React.RefObject<HTMLInputElement | null>,
	enabled: boolean,
) {
	React.useEffect(() => {
		if (!enabled) return;
		const handleKeyDown = (event: KeyboardEvent) => {
			const modifier = isApple
				? event.metaKey && !event.ctrlKey
				: event.ctrlKey && !event.metaKey;
			if (!modifier || event.altKey || event.shiftKey) return;
			if (event.key.toLowerCase() !== "f" || event.defaultPrevented) return;

			const input = inputRef.current;
			if (!input || document.activeElement === input) return;
			// An open popover or menu holds focus, and hides the field behind it.
			if (document.querySelector(".MuiModal-root")) return;

			event.preventDefault();
			input.focus();
			input.select();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [inputRef, enabled]);
}
