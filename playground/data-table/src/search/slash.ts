/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/

interface Slash<F> {
	/** What was typed before the slash, with the space after it. */
	before: string;
	/** What was typed after the slash. */
	name: string;
	/** The filters whose name has a word that starts with it. */
	fields: F[];
}

/**
 * Finds a `/` that asks for a filter, such as in `drain /st`.
 *
 * It counts only at the start or after a space, and only while a filter matches.
 * Otherwise the whole text is words to search for, as in "Drain pipe / Beam".
 */
export function parseSlash<F extends { label: string }>(
	text: string,
	fields: F[],
): Slash<F> | null {
	const match = /^(|.*\s)\/([^/]*)$/.exec(text);
	if (!match) return null;
	const [, before, name] = match;
	const matching = fields.filter(({ label }) =>
		` ${label}`.toLowerCase().includes(` ${name}`.toLowerCase()),
	);
	return matching.length ? { before, name, fields: matching } : null;
}

/** Replaces what comes after the slash with a whole filter name. */
export const completeSlash = (slash: Slash<unknown>, label: string) =>
	`${slash.before}/${label.toLowerCase()}`;
