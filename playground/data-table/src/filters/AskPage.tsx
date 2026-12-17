/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { flushSync } from "react-dom";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { NotesGrid } from "../Notes.tsx";
import { PageHeader } from "../pages.tsx";
import { examples, interpret } from "./ask.ts";
import { ClashResults } from "./ClashResults.tsx";
import { clashes, clashFields, isInSpan, matchesClash } from "./clashes.ts";
import { useClashFilters } from "./PrototypePages.tsx";
import { describeValues } from "./useCollectionFilters.ts";

import type { Suggestion } from "./ask.ts";
import type { Clash } from "./clashes.ts";
import type { CollectionFilters, Conditions } from "./useCollectionFilters.ts";

import appStyles from "../App.module.css";
import styles from "./filters.module.css";

const notes = {
	shown: [
		{
			title: "Ask “open clearance clashes on beams”",
			text: "Two normal chips and a search for “Beam”, the same as setting them by hand. 2 of 8.",
		},
		{
			title: "Ask “open clashes that need more room”",
			text: "Status: Open turns on. Type: Clearance is only suggested, and the count doesn't change until you accept it.",
		},
		{
			title: "Then ask “everything that isn't resolved”",
			text: "The new request replaces the filters and search. Undo brings the last ones back.",
		},
		{
			title: "Ask “clashes older than 30 days”",
			text: "There is no date field, so nothing changes. You can search for the words instead.",
		},
		{
			title: "Type a request of your own",
			text: "The answers are scripted, so the page says it only knows its six examples.",
		},
	],
	undecided: [
		{
			title: "Where should the cut-offs be?",
			text: "Now: 0.85 or more turns a value on, and 0.5 or more suggests it. These are placeholders. Real ones need labelled example requests.",
		},
		{
			title: "Is one question per value right?",
			text: "Now: yes, so “new or open” can turn on both. It means more questions per request as fields grow.",
		},
		{
			title: "Does a new request replace the filters, or add to them?",
			text: "Now: it replaces them, with Undo. Adding could quietly keep a filter from the last request.",
		},
		{
			title: "What happens when a request isn't understood?",
			text: "Now: nothing changes, and a button searches for the words instead. Searching a whole sentence straight away would usually show nothing.",
		},
		{
			title: "Do people trust and correct filters set this way?",
			text: "The question this page is for. It needs people to try it.",
		},
	],
};

export function AskPage() {
	return (
		<>
			<PageHeader title="Ask for filters">
				Say what you want to see in your own words, and the filters are set for
				you as normal chips. The answers here are simulated: this demo knows
				only its six example requests. Fictional data.
			</PageHeader>
			<Prototype />
			<NotesGrid
				shownTitle="Things to try"
				shown={notes.shown}
				undecided={notes.undecided}
			/>
		</>
	);
}

// ----------------------------------------------------------------------------

interface Snapshot {
	conditions: Conditions;
	search: string;
}

function Prototype() {
	const filters = useClashFilters();

	const [request, setRequest] = React.useState("");
	const [message, setMessage] = React.useState("");
	const [suggestions, setSuggestions] = React.useState<Suggestion[]>([]);
	/** The words of a request that wasn't understood, to offer a search for. */
	const [words, setWords] = React.useState<string | null>(null);
	const [undo, setUndo] = React.useState<Snapshot | null>(null);

	const inputRef = React.useRef<HTMLInputElement>(null);
	const outcomeRef = React.useRef<HTMLDivElement>(null);
	const undoRef = React.useRef<HTMLButtonElement>(null);
	const suggestionsRef = React.useRef<HTMLUListElement>(null);
	const examplesId = React.useId();

	const snapshot = (): Snapshot => ({
		conditions: filters.conditions,
		search: filters.search,
	});

	const submit = (event: React.FormEvent) => {
		event.preventDefault();
		const text = request.trim();
		if (!text) return;

		const result = interpret({ request: text });
		setSuggestions([]);
		setWords(null);
		if (result.kind === "unknown") {
			setMessage(
				"This demo only knows its six examples. Choose one and press Ask. Nothing has changed.",
			);
			return;
		}
		if (result.kind === "not-understood") {
			setMessage(
				`Not understood. ${result.reason} Your filters and search haven't changed.`,
			);
			setWords(text);
			return;
		}

		// Replaces, so nothing is left over from the last request.
		setUndo(snapshot());
		filters.setConditions(result.on);
		filters.setSearch(result.search);
		setSuggestions(result.suggested);
		setMessage(describeOutcome({ ...result, filters }));
	};

	const accept = (suggestion: Suggestion) => {
		const { fieldId, value } = suggestion;
		const remaining = suggestions.filter((other) => other !== suggestion);
		flushSync(() => {
			// A union, so a value that is already on stays on.
			const chosen = filters.conditions[fieldId] ?? [];
			if (!chosen.includes(value)) {
				filters.setValues(fieldId, [...chosen, value]);
			}
			setSuggestions(remaining);
			setMessage(`Turned on ${nameOf(suggestion)}.`);
		});
		focusAfterSuggestion(remaining);
	};

	const dismiss = (suggestion: Suggestion) => {
		const remaining = suggestions.filter((other) => other !== suggestion);
		flushSync(() => {
			setSuggestions(remaining);
			setMessage(`Left ${nameOf(suggestion)} off.`);
		});
		focusAfterSuggestion(remaining);
	};

	/** The button that was pressed has gone. */
	const focusAfterSuggestion = (remaining: Suggestion[]) => {
		const next = remaining.length
			? suggestionsRef.current?.querySelector<HTMLElement>("button")
			: outcomeRef.current;
		next?.focus();
	};

	const searchWords = () => {
		if (words === null) return;
		flushSync(() => {
			setUndo(snapshot());
			filters.setSearch(words);
			setWords(null);
			setMessage(`Searched for “${words}”.`);
		});
		undoRef.current?.focus();
	};

	const restore = () => {
		if (!undo) return;
		filters.setConditions(undo.conditions);
		filters.setSearch(undo.search);
		setUndo(null);
		setSuggestions([]);
		setWords(null);
		setMessage("Undone. Your filters and search are back as they were.");
		inputRef.current?.focus();
	};

	return (
		<section aria-label="Prototype" className={appStyles.question}>
			<div className={styles.shell}>
				<div className={styles.shellHeader}>
					<Typography className={appStyles.heading}>Clash review</Typography>
					<Divider
						orientation="vertical"
						role="presentation"
						className={styles.shellDivider}
					/>
					<Typography color="textSecondary">River bridge</Typography>
				</div>
				<div className={`${styles.shellBody} ${styles.askBody}`}>
					<div className={styles.ask}>
						<form className={styles.askForm} onSubmit={submit}>
							<TextField
								className={styles.askField}
								label="Ask for filters"
								placeholder="For example, open clashes on beams"
								value={request}
								onChange={(event) => setRequest(event.target.value)}
								inputRef={inputRef}
								autoComplete="off"
							/>
							<Button type="submit" variant="contained" color="primary">
								Ask
							</Button>
						</form>

						<div className={styles.askExamples}>
							<Typography id={examplesId} color="textSecondary">
								Examples (simulated answers)
							</Typography>
							<ul
								role="list"
								aria-labelledby={examplesId}
								className={styles.plainButtons}
							>
								{examples.map((example) => (
									<li key={example}>
										<Button
											variant="outlined"
											className={styles.exampleButton}
											onClick={() => {
												setRequest(example);
												inputRef.current?.focus();
											}}
										>
											{example}
										</Button>
									</li>
								))}
							</ul>
						</div>

						{/* Always there and filled in later, so screen readers notice it change. */}
						<div className={styles.outcome}>
							<Typography
								ref={outcomeRef}
								role="status"
								tabIndex={-1}
								data-testid="ask-outcome"
								className={styles.outcomeText}
							>
								{message}
							</Typography>
							{(words !== null || undo) && (
								<div className={styles.actions}>
									{words !== null && (
										<Button variant="outlined" onClick={searchWords}>
											Search for these words instead
										</Button>
									)}
									{undo && (
										<Button ref={undoRef} variant="outlined" onClick={restore}>
											Undo
										</Button>
									)}
								</div>
							)}
						</div>

						{suggestions.length > 0 && (
							<ul
								ref={suggestionsRef}
								role="list"
								aria-label="Suggestions"
								className={styles.suggestions}
							>
								{suggestions.map((suggestion) => (
									<li
										key={`${suggestion.fieldId}:${suggestion.value}`}
										className={styles.suggestion}
									>
										<span className={styles.suggestionName}>
											<strong>Suggested:</strong> {nameOf(suggestion)}
										</span>
										<Typography color="textSecondary">
											If accepted, {countIfAccepted({ filters, suggestion })} of{" "}
											{filters.total}
										</Typography>
										<span className={styles.actions}>
											<Button
												variant="outlined"
												aria-label={`Accept ${nameOf(suggestion)}`}
												onClick={() => accept(suggestion)}
											>
												Accept
											</Button>
											<Button
												variant="text"
												aria-label={`Dismiss ${nameOf(suggestion)}`}
												onClick={() => dismiss(suggestion)}
											>
												Dismiss
											</Button>
										</span>
									</li>
								))}
							</ul>
						)}
					</div>

					<ClashResults
						filters={filters}
						layout="table"
						source="From River bridge"
					/>
				</div>
			</div>
		</section>
	);
}

// ----------------------------------------------------------------------------

const andList = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** In the same words as its chip would use, such as "Type: Clearance". */
function nameOf(suggestion: Suggestion) {
	const field = clashFields.find(({ id }) => id === suggestion.fieldId);
	return `${field?.label}: ${suggestion.value}`;
}

function describeOutcome(opts: {
	on: Conditions;
	suggested: Suggestion[];
	search: string;
	filters: CollectionFilters<Clash>;
}) {
	const { on, suggested, search, filters } = opts;
	const turnedOn = filters.fields
		.filter((field) => on[field.id])
		.map((field) => `${field.label}: ${describeValues(field, on[field.id])}`);
	const parts = [
		turnedOn.length
			? `Turned on ${andList.format(turnedOn)}.`
			: !search && "Nothing turned on.",
		search && `Searched for “${search}”.`,
		suggested.length > 0 &&
			`Suggested, off until you accept it: ${andList.format(suggested.map(nameOf))}.`,
	];
	return parts.filter(Boolean).join(" ");
}

/** The same rule as `useCollectionFilters`, with one more value allowed. */
function countIfAccepted(opts: {
	filters: CollectionFilters<Clash>;
	suggestion: Suggestion;
}) {
	const { filters, suggestion } = opts;
	const conditions = {
		...filters.conditions,
		[suggestion.fieldId]: [
			...(filters.conditions[suggestion.fieldId] ?? []),
			suggestion.value,
		],
	};
	const text = filters.search.trim();
	return clashes.filter(
		(clash) =>
			isInSpan(clash, filters.scope) &&
			(!text || matchesClash(clash, text)) &&
			clashFields.every(
				({ id, getValue }) =>
					!conditions[id] || conditions[id].includes(getValue(clash)),
			),
	).length;
}
