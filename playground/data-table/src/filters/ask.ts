/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
// Turns a request in someone's own words into filters. The model only answers
// yes/no questions with a probability; code decides what happens with each answer.
import { clashes, clashFields } from "./clashes.ts";

import type { Conditions } from "./useCollectionFilters.ts";

/** One yes/no question, such as "Does this ask for Status: Open?". */
export interface Question {
	id: string;
	text: string;
}

/**
 * Answers every question with a probability from 0 to 1, or returns `null` when
 * it can't answer at all. The only thing to swap for a live model.
 */
export type Model = (opts: {
	request: string;
	questions: Question[];
}) => Record<string, number> | null;

export interface Suggestion {
	fieldId: string;
	value: string;
}

export type Interpretation =
	| { kind: "unknown" }
	| { kind: "not-understood"; reason: string }
	| {
			kind: "understood";
			on: Conditions;
			suggested: Suggestion[];
			/** An element name found in the request, or "". */
			search: string;
	  };

/** Placeholders. Real cut-offs need labelled example requests. */
export const cutOffs = { on: 0.85, suggest: 0.5 };

/**
 * Interprets one request. Only an understood request should change any filters.
 */
export function interpret(opts: {
	request: string;
	model?: Model;
}): Interpretation {
	const { request, model = scriptedModel } = opts;
	const answers = model({ request, questions });
	if (!answers) return { kind: "unknown" };

	const missing = missingFields.find(
		({ id }) => (answers[id] ?? 0) >= cutOffs.on,
	);
	if (missing) return { kind: "not-understood", reason: missing.reason };

	const on: Conditions = {};
	const suggested: Suggestion[] = [];
	for (const { fieldId, value, id } of valueQuestions) {
		const probability = answers[id] ?? 0;
		if (probability >= cutOffs.on) {
			on[fieldId] = [...(on[fieldId] ?? []), value];
		} else if (probability >= cutOffs.suggest) {
			suggested.push({ fieldId, value });
		}
	}

	const search = findElementName(request);
	if (!Object.keys(on).length && !suggested.length && !search) {
		return { kind: "not-understood", reason: nothingMatched };
	}
	return { kind: "understood", on, suggested, search };
}

// ----------------------------------------------------------------------------

const valueQuestions = clashFields.flatMap((field) =>
	field.values.map((value) => ({
		id: `${field.id}:${value}`,
		fieldId: field.id,
		value,
		text: `Does this ask for ${field.label}: ${value}?`,
	})),
);

/**
 * Things people ask for that no field holds. A yes here means the request can't
 * be met, so nothing changes. The model gives no reasons, so code writes them.
 */
const missingFields = [
	{
		id: "missing:date",
		text: "Does this ask about dates or ages?",
		reason: "There is no date field.",
	},
];

const nothingMatched = `It didn't match any ${new Intl.ListFormat("en-GB", { type: "disjunction" }).format(clashFields.map((field) => field.label))}, or an element name.`;

const questions: Question[] = [...valueQuestions, ...missingFields].map(
	({ id, text }) => ({ id, text }),
);

/** Element names in the data, without their numbers: "Beam 12" gives "Beam". */
const elementNames = [
	...new Set(
		clashes.flatMap((clash) =>
			clash.elements.split(" / ").map((name) => name.replace(/\s+\d+$/, "")),
		),
	),
];

/** Code, not the model, finds element names, so the search is always a real name. */
function findElementName(request: string) {
	const text = normalize(request);
	const found = elementNames.filter((name) =>
		new RegExp(`\\b${name.toLowerCase()}s?\\b`).test(text),
	);
	// A search holds one word, so more than one name is left for the person.
	return found.length === 1 ? found[0] : "";
}

function normalize(request: string) {
	return request
		.toLowerCase()
		.replaceAll("’", "'")
		.replace(/[.?!\s]+$/, "")
		.replace(/\s+/g, " ")
		.trim();
}

// ----------------------------------------------------------------------------

/** Simulated answers to the example requests, by question ID. */
const script: Record<string, Record<string, number>> = {
	"show me open clashes": { "status:Open": 0.97 },
	"which clashes involve beams": {},
	"open clashes on beams": { "status:Open": 0.97 },
	"open clearance clashes on beams": {
		"status:New": 0.05,
		"status:Open": 0.97,
		"status:Resolved": 0.02,
		"type:Clearance": 0.95,
		"type:Collision": 0.04,
	},
	"new or open collisions": {
		"status:New": 0.93,
		"status:Open": 0.96,
		"status:Resolved": 0.03,
		"type:Clearance": 0.05,
		"type:Collision": 0.94,
	},
	"everything that isn't resolved": {
		"status:New": 0.9,
		"status:Open": 0.91,
		"status:Resolved": 0.04,
		"type:Clearance": 0.3,
		"type:Collision": 0.3,
	},
	"parts that are too close together": {
		"status:New": 0.2,
		"status:Open": 0.3,
		"status:Resolved": 0.05,
		"type:Clearance": 0.72,
		"type:Collision": 0.25,
	},
	"open clashes that need more room": {
		"status:New": 0.1,
		"status:Open": 0.93,
		"status:Resolved": 0.03,
		"type:Clearance": 0.68,
		"type:Collision": 0.12,
	},
	"clashes older than 30 days": {
		"status:New": 0.1,
		"status:Open": 0.15,
		"status:Resolved": 0.05,
		"type:Clearance": 0.1,
		"type:Collision": 0.1,
		"missing:date": 0.97,
	},
};

/** The requests the scripted model knows, as the page offers them. */
export const examples = Object.keys(script);

/** Knows only the example requests. */
const scriptedModel: Model = ({ request }) =>
	Object.hasOwn(script, normalize(request)) ? script[normalize(request)] : null;
