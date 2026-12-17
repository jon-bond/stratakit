/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import type { FilterField } from "./useCollectionFilters.ts";

/** Fictional data. Dates are ISO strings, so they compare as text. */

/** A fixed "today", so date presets and tests don't drift. */
const today = "2026-12-17";

// Accounts

interface Account {
	id: string;
	name: string;
	login: string;
}

const firstNames = [
	"Alex", "Amira", "Ben", "Carla", "Dev", "Elena", "Femi", "Grace", "Hugo",
	"Ines", "Jamal", "Keiko", "Liam", "Maya", "Noah", "Olga", "Priya", "Quinn",
	"Rosa", "Sam", "Tariq", "Uma", "Viktor", "Wen", "Yara", "Zane", "Anders",
	"Bianca", "Chidi", "Dara", "Emil", "Farah", "Gus", "Hana", "Ivan", "Jules",
	"Kofi", "Lena", "Marco", "Nadia",
]; // biome-ignore format: dense list
const lastNames = [
	"Adler", "Banerjee", "Castillo", "Dubois", "Eriksen", "Fofana", "Garcia",
	"Haddad", "Ivanov", "Jensen", "Kowalski", "Lindqvist", "Mbeki", "Nakamura",
	"Okafor", "Petrov", "Quispe", "Rossi", "Silva", "Tanaka", "Umar", "Varga",
	"Weber", "Xu", "Yilmaz", "Zielinski", "Abbott", "Brandt", "Costa", "Demir",
	"Ek",
]; // biome-ignore format: dense list

/**
 * Over 1,000 accounts, the same on every run. The two Jane Does come first and
 * have different logins. Other names repeat too, with numbered logins.
 */
const accounts: Account[] = (() => {
	const list: Account[] = [];
	const loginCounts = new Map<string, number>();
	const add = (opts: { name: string; login?: string }) => {
		const { name } = opts;
		const base = opts.login ?? name.toLowerCase().replace(/\s+/g, ".");
		const seen = (loginCounts.get(base) ?? 0) + 1;
		loginCounts.set(base, seen);
		list.push({
			id: `acct-${String(list.length + 1).padStart(4, "0")}`,
			name,
			login: seen > 1 ? `${base}${seen}` : base,
		});
	};
	add({ name: "Jane Doe", login: "jane.doe" });
	add({ name: "Jane Doe", login: "jdoe" });
	for (let i = 0; list.length < 1300; i++) {
		const name = `${firstNames[i % firstNames.length]} ${lastNames[i % lastNames.length]}`;
		// 40 and 31 are coprime, so names cycle through 1,240 pairs, then repeat.
		if (name !== "Jane Doe") add({ name });
	}
	return list;
})();

const accountsById = new Map(accounts.map((account) => [account.id, account]));

function getAccount(id: string) {
	return accountsById.get(id);
}

/** Accounts whose name or login contains the text, in account order. */
function findAccounts(query: string) {
	const text = query.trim().toLowerCase();
	if (!text) return [];
	return accounts.filter(
		(account) =>
			account.name.toLowerCase().includes(text) ||
			account.login.toLowerCase().includes(text),
	);
}

/** "Jane Doe (jdoe)". The login tells duplicate names apart. */
function describeAccount(account: Account) {
	return `${account.name} (${account.login})`;
}

// Issues

const statuses = ["Open", "Closed", "In review", "Rejected"] as const;

interface Issue {
	id: string;
	title: string;
	status: (typeof statuses)[number];
	/** An account ID. */
	assignee: string;
	/** ISO date. */
	opened: string;
	usersAffected: number;
	highPriority: boolean;
}

const jane = accounts[0].id;
const otherJane = accounts[1].id;
const other = (index: number) => accounts[index].id;

const issues: Issue[] = (
	[
		[
			"I-101",
			"Bearing report fails to export",
			"Open",
			jane,
			"2026-12-15",
			42,
			true,
		],
		[
			"I-102",
			"Clash list loses its sort order",
			"Open",
			jane,
			"2026-12-03",
			17,
			false,
		],
		[
			"I-103",
			"Cards overflow on narrow screens",
			"Open",
			jane,
			"2026-10-21",
			9,
			false,
		],
		[
			"I-104",
			"Duplicate notifications on resolve",
			"Open",
			jane,
			"2026-02-11",
			120,
			true,
		],
		[
			"I-105",
			"Pier schedule imports twice",
			"Closed",
			jane,
			"2026-12-09",
			5,
			false,
		],
		[
			"I-106",
			"Wrong units in the span summary",
			"Closed",
			jane,
			"2026-08-30",
			31,
			false,
		],
		[
			"I-107",
			"Viewer crashes on large models",
			"In review",
			jane,
			"2026-12-12",
			76,
			true,
		],
		[
			"I-108",
			"Comments vanish after refresh",
			"Rejected",
			jane,
			"2025-11-04",
			3,
			false,
		],
		[
			"I-109",
			"Slow search in large projects",
			"Open",
			otherJane,
			"2026-12-16",
			58,
			true,
		],
		[
			"I-110",
			"Export button is hidden",
			"Open",
			otherJane,
			"2026-11-25",
			12,
			false,
		],
		[
			"I-111",
			"Dark mode loses focus ring",
			"Open",
			otherJane,
			"2026-06-18",
			25,
			false,
		],
		[
			"I-112",
			"Inspection photos upload slowly",
			"Closed",
			otherJane,
			"2026-09-02",
			14,
			false,
		],
		[
			"I-113",
			"Deck slab labels overlap",
			"Open",
			other(10),
			"2026-12-11",
			8,
			false,
		],
		[
			"I-114",
			"Sign-in loops on expired sessions",
			"Open",
			other(10),
			"2026-12-17",
			210,
			true,
		],
		[
			"I-115",
			"Beam list misses new beams",
			"In review",
			other(10),
			"2026-11-20",
			19,
			false,
		],
		[
			"I-116",
			"Report footer shows wrong date",
			"Open",
			other(250),
			"2026-12-01",
			6,
			false,
		],
		[
			"I-117",
			"Handrail model is not selectable",
			"Closed",
			other(250),
			"2026-03-14",
			4,
			false,
		],
		[
			"I-118",
			"Share link opens a blank page",
			"Open",
			other(250),
			"2026-12-14",
			64,
			true,
		],
		[
			"I-119",
			"Tooltip text is cut off",
			"Rejected",
			other(512),
			"2026-04-27",
			2,
			false,
		],
		[
			"I-120",
			"Cable tray count is off by one",
			"Open",
			other(512),
			"2026-07-08",
			11,
			false,
		],
		[
			"I-121",
			"Filter chips wrap badly",
			"In review",
			other(512),
			"2026-12-05",
			33,
			false,
		],
		[
			"I-122",
			"Drain pipe data missing",
			"Open",
			other(777),
			"2025-12-20",
			15,
			true,
		],
		[
			"I-123",
			"Offline mode never syncs",
			"Open",
			other(777),
			"2026-12-10",
			88,
			true,
		],
		[
			"I-124",
			"Bridge deck colours are wrong",
			"Closed",
			other(777),
			"2026-01-19",
			7,
			false,
		],
		[
			"I-125",
			"Duct clearance rule is ignored",
			"Rejected",
			other(999),
			"2026-05-06",
			1,
			false,
		],
		[
			"I-126",
			"Pier 3 photo has no caption",
			"Open",
			other(999),
			"2026-11-02",
			3,
			false,
		],
		[
			"I-127",
			"Revision history is empty",
			"Closed",
			other(999),
			"2026-11-18",
			22,
			false,
		],
		[
			"I-128",
			"Print layout cuts the margin",
			"In review",
			other(1200),
			"2026-12-13",
			10,
			false,
		],
		[
			"I-129",
			"Role changes need a reload",
			"Open",
			other(1200),
			"2026-10-05",
			47,
			false,
		],
		[
			"I-130",
			"Expansion joint tag is missing",
			"Open",
			other(1200),
			"2026-12-08",
			5,
			true,
		],
	] as const
).map(([id, title, status, assignee, opened, usersAffected, highPriority]) => ({
	id,
	title,
	status,
	assignee,
	opened,
	usersAffected,
	highPriority,
}));

/** IDs match from the start, and titles match anywhere. Never the assignee. */
function matchesIssue(issue: Issue, search: string) {
	const text = search.toLowerCase();
	return (
		issue.id.toLowerCase().startsWith(text) ||
		issue.title.toLowerCase().includes(text)
	);
}

/** Issues have one fixed scope. */
const issueScope = "All issues";
const isInIssueScope = (_issue: Issue, _scope: string) => true;

// Dates

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});
const formatDate = (iso: string) => dayFormatter.format(new Date(iso));

function addDays(opts: { iso: string; days: number }) {
	const date = new Date(opts.iso);
	date.setUTCDate(date.getUTCDate() + opts.days);
	return date.toISOString().slice(0, 10);
}

/** Each preset is an inclusive range that ends on `today`. */
const datePresets = [
	{
		id: "last-7",
		label: "Last 7 days",
		from: addDays({ iso: today, days: -7 }),
	},
	{
		id: "last-30",
		label: "Last 30 days",
		from: addDays({ iso: today, days: -30 }),
	},
	{ id: "this-year", label: "This year", from: `${today.slice(0, 4)}-01-01` },
].map((preset) => ({ ...preset, condition: preset.id }));

/** A custom range as a condition. Either end may be empty. */
const rangeCondition = (opts: { from: string; to: string }) =>
	`${opts.from}..${opts.to}`;

/** A condition is a preset ID or a `from..to` range. */
function getDateRange(condition: string) {
	const preset = datePresets.find((p) => p.id === condition);
	if (preset) return { from: preset.from, to: today };
	const [from = "", to = ""] = condition.split("..");
	return { from, to };
}

function describeDateCondition(condition: string) {
	const preset = datePresets.find((p) => p.id === condition);
	if (preset) return preset.label;
	const { from, to } = getDateRange(condition);
	if (from && to) return `${formatDate(from)} to ${formatDate(to)}`;
	return from ? `From ${formatDate(from)}` : `Up to ${formatDate(to)}`;
}

// Filter model

/** Status is a value list, Assigned to has 1,000+ values, so it names none. */
const issueFields: FilterField<Issue>[] = [
	{
		id: "status",
		label: "Status",
		kind: "list",
		values: [...statuses],
		getValue: (issue) => issue.status,
	},
	{
		id: "assignee",
		label: "Assigned to",
		kind: "assignee",
		values: [],
		getValue: (issue) => issue.assignee,
		describe: (chosen) =>
			chosen
				.map((id) => accountsById.get(id))
				.filter((account) => account !== undefined)
				.map(describeAccount)
				.join(" or "),
	},
	{
		id: "opened",
		label: "Open date",
		kind: "date",
		values: [],
		getValue: (issue) => issue.opened,
		matches: (issue, [condition]) => {
			const { from, to } = getDateRange(condition);
			return (!from || issue.opened >= from) && (!to || issue.opened <= to);
		},
		describe: ([condition]) => describeDateCondition(condition),
	},
	{
		id: "highPriority",
		label: "High priority",
		kind: "tri-state",
		/** Any is no condition. */
		values: ["Yes", "No"],
		getValue: (issue) => (issue.highPriority ? "Yes" : "No"),
	},
];

export type { Account, Issue };

export {
	accounts,
	datePresets,
	describeAccount,
	describeDateCondition,
	findAccounts,
	formatDate,
	getAccount,
	getDateRange,
	isInIssueScope,
	issueFields,
	issueScope,
	issues,
	matchesIssue,
	rangeCondition,
	statuses,
	today,
};
