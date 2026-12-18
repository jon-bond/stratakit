/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import { expect, test } from "@playwright/test";
import {
	accounts,
	datePresets,
	findAccounts,
	issueFields,
	issues,
	matchesIssue,
	today,
} from "../src/filters/issues.ts";
import {
	applyConditions,
	describeValues,
} from "../src/filters/useCollectionFilters.ts";

import type { Conditions } from "../src/filters/useCollectionFilters.ts";

const ids = (list: { id: string }[]) => list.map((issue) => issue.id);
const filter = (conditions: Conditions) =>
	applyConditions({ records: issues, fields: issueFields, conditions });
function defined<T>(value: T | undefined): T {
	if (value === undefined) throw new Error("Expected a value");
	return value;
}
const field = (id: string) => defined(issueFields.find((f) => f.id === id));
const preset = (id: string) =>
	defined(datePresets.find((p) => p.id === id)).condition;
const janes = findAccounts("Jane Doe");
const jane = janes[0];

test.describe("issue data", () => {
	test("has fictional issues and over 1,000 accounts", () => {
		expect(issues.length).toBeGreaterThanOrEqual(20);
		expect(issues.length).toBeLessThanOrEqual(40);
		expect(accounts.length).toBeGreaterThan(1000);
		expect(new Set(accounts.map((a) => a.id)).size).toBe(accounts.length);
		expect(new Set(accounts.map((a) => a.login)).size).toBe(accounts.length);
		expect(today).toBe("2026-12-17");
	});

	test("finds duplicate names by login", () => {
		expect(janes.length).toBeGreaterThanOrEqual(2);
		expect(new Set(janes.map((a) => a.login)).size).toBe(janes.length);
		const [first, second] = janes;
		const byLogin = findAccounts(first.login).map((a) => a.id);
		expect(byLogin).toContain(first.id);
		expect(byLogin).not.toContain(second.id);
		expect(findAccounts("no such person")).toEqual([]);
	});
});

test.describe("filter model", () => {
	test("Open and Jane Doe combine with AND in either order", () => {
		const open = filter({ status: ["Open"] });
		const mine = filter({ assignee: [jane.id] });
		const both = filter({ status: ["Open"], assignee: [jane.id] });
		const reversed = filter({ assignee: [jane.id], status: ["Open"] });
		expect(issues.length).toBeGreaterThan(open.length);
		expect(open.length).toBeGreaterThan(both.length);
		expect(mine.length).toBeGreaterThan(both.length);
		expect(both.length).toBeGreaterThan(0);
		expect(ids(reversed)).toEqual(ids(both));
		for (const issue of both) {
			expect(issue.status).toBe("Open");
			expect(issue.assignee).toBe(jane.id);
		}
		// The other Jane Doe has open issues too, which must not leak in.
		const bothJanes = filter({
			status: ["Open"],
			assignee: janes.map((a) => a.id),
		});
		expect(bothJanes.length).toBeGreaterThan(both.length);
	});

	test("status is OR within the field", () => {
		const either = filter({ status: ["Open", "Closed"] });
		expect(either.length).toBe(
			filter({ status: ["Open"] }).length +
				filter({ status: ["Closed"] }).length,
		);
	});

	test("date presets are relative to the fixed today", () => {
		const week = filter({ opened: [preset("last-7")] });
		const month = filter({ opened: [preset("last-30")] });
		const year = filter({ opened: [preset("this-year")] });
		expect(week.length).toBeGreaterThan(0);
		for (const issue of week) {
			expect(issue.opened >= "2026-12-10" && issue.opened <= today).toBe(true);
		}
		expect(month.length).toBeGreaterThan(week.length);
		for (const issue of month) expect(issue.opened >= "2026-11-17").toBe(true);
		expect(year.length).toBeGreaterThanOrEqual(month.length);
		expect(year.length).toBeLessThan(issues.length);
		for (const issue of year)
			expect(issue.opened.startsWith("2026")).toBe(true);
	});

	test("custom date range, with either end left open", () => {
		const range = (value: string) => filter({ opened: [value] });
		const inRange = range("2026-11-01..2026-11-30");
		expect(inRange.length).toBeGreaterThan(0);
		for (const issue of inRange) {
			expect(issue.opened >= "2026-11-01" && issue.opened <= "2026-11-30").toBe(
				true,
			);
		}
		const from = range("2026-12-01..");
		expect(from.length).toBeGreaterThan(0);
		for (const issue of from) expect(issue.opened >= "2026-12-01").toBe(true);
		const to = range("..2026-01-31");
		expect(to.length).toBeGreaterThan(0);
		for (const issue of to) expect(issue.opened <= "2026-01-31").toBe(true);
	});

	test("High priority tri-state: Any is no condition", () => {
		const yes = filter({ highPriority: ["Yes"] });
		const no = filter({ highPriority: ["No"] });
		expect(yes.length).toBeGreaterThan(0);
		expect(no.length).toBeGreaterThan(0);
		expect(yes.every((i) => i.highPriority)).toBe(true);
		expect(no.every((i) => !i.highPriority)).toBe(true);
		expect(yes.length + no.length).toBe(issues.length);
		expect(filter({}).length).toBe(issues.length);
	});

	test("search matches ID and title only", () => {
		const issue = issues[0];
		expect(matchesIssue(issue, issue.id.toLowerCase())).toBe(true);
		expect(matchesIssue(issue, issue.title.split(" ")[0])).toBe(true);
		expect(matchesIssue(issue, jane.login)).toBe(false);
	});

	test("describes conditions without walking the accounts", () => {
		expect(describeValues(field("status"), ["Open", "Closed"])).toBe(
			"Open or Closed",
		);
		const text = describeValues(field("assignee"), [jane.id]);
		expect(text).toContain("Jane Doe");
		expect(text).toContain(jane.login);
		expect(describeValues(field("opened"), ["2026-11-01..2026-11-30"])).toBe(
			"1 Nov 2026 to 30 Nov 2026",
		);
		expect(describeValues(field("opened"), [preset("last-7")])).toBe(
			"Last 7 days",
		);
		expect(describeValues(field("highPriority"), ["Yes"])).toBe("Yes");
		expect(describeValues(field("highPriority"), [])).toBe("Any");
	});
});
