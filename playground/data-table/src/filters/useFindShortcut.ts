/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";

const isApple = /mac|iphone|ipad/i.test(navigator.platform);

/** How a shortcut is written on screen, and for `aria-keyshortcuts`. */
export const describeShortcut = (key: string) =>
	isApple
		? { label: `⌘${key}`, aria: `Meta+${key}` }
		: { label: `Ctrl ${key}`, aria: `Control+${key}` };

/** Whether this is ⌘ or Ctrl with the key, and nothing has acted on it yet. */
export function isShortcut(event: KeyboardEvent, key: string) {
	const modifier = isApple
		? event.metaKey && !event.ctrlKey
		: event.ctrlKey && !event.metaKey;
	return (
		modifier &&
		!event.altKey &&
		!event.shiftKey &&
		event.key.toLowerCase() === key.toLowerCase() &&
		!event.defaultPrevented
	);
}

/**
 * Whether a dialog, popover or menu is open. It holds focus, and hides the page
 * behind it. One that is still fading out is hidden, and doesn't count.
 */
export const isPageCovered = () =>
	document.querySelector(".MuiModal-root:not([aria-hidden=true])") !== null;

export const findShortcut = describeShortcut("F");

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
			const input = inputRef.current;
			if (!input || document.activeElement === input) return;
			if (!isShortcut(event, "F") || isPageCovered()) return;

			event.preventDefault();
			input.focus();
			input.select();
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [inputRef, enabled]);
}
