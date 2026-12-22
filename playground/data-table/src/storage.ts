/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/

/** Reading localStorage itself can throw when site data is blocked. */
export function readSetting(key: string) {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/** Preferences can live in memory, but an explicit Save needs to report failure. */
export function writeSetting(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
		return true;
	} catch {
		return false;
	}
}
