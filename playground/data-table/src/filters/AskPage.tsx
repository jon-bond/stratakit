/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { flushSync } from "react-dom";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { svgSearch } from "@stratakit/icons/search";
import { svgUndo } from "@stratakit/icons/undo";
import { Icon } from "@stratakit/mui";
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
			title: "Search for “C-104”",
			text: "Press Enter to search IDs and element names within the active filters.",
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
				Focus the search field to try a question, or type to preview matching
				filters. Choose a suggestion to replace the current filters, or press
				Enter to search IDs and element names. Suggestions are simulated using
				fictional data.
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

	const [message, setMessage] = React.useState("");
	const [suggestions, setSuggestions] = React.useState<Suggestion[]>([]);
	/** The words of a request that wasn't understood, to offer a search for. */
	const [words, setWords] = React.useState<string | null>(null);
	const [undo, setUndo] = React.useState<Snapshot | null>(null);

	const inputRef = React.useRef<HTMLInputElement>(null);
	const outcomeRef = React.useRef<HTMLDivElement>(null);
	const undoRef = React.useRef<HTMLButtonElement>(null);
	const suggestionsRef = React.useRef<HTMLUListElement>(null);

	const snapshot = (): Snapshot => ({
		conditions: filters.conditions,
		search: filters.search,
	});

	const resetFeedback = () => {
		setUndo(null);
		setSuggestions([]);
		setWords(null);
		setMessage("");
	};

	const clear = (includeSearch: boolean) => {
		resetFeedback();
		setUndo(snapshot());
		if (includeSearch && filters.search) {
			filters.clearSearchAndConditions();
			setMessage(
				Object.keys(filters.conditions).length
					? "Search and filters cleared."
					: "Search cleared.",
			);
		} else {
			filters.clearConditions();
			setMessage("Filters cleared.");
		}
	};

	// Only manual edits invalidate the last Ask action. Applying and restoring
	// a request use the underlying setters directly.
	const manualFilters: CollectionFilters<Clash> = {
		...filters,
		setValues: (field, values) => {
			resetFeedback();
			filters.setValues(field, values);
		},
		toggleValue: (option) => {
			resetFeedback();
			filters.toggleValue(option);
		},
		clearConditions: () => clear(false),
		clearSearchAndConditions: () => clear(true),
	};

	const search = (text: string) => {
		setUndo(text === filters.search ? null : snapshot());
		filters.setSearch(text);
		setSuggestions([]);
		setWords(null);
		setMessage(text ? `Searched for “${text}”.` : "Cleared search.");
	};

	const apply = (text: string) => {
		const result = interpret({ request: text });
		if (result.kind === "unknown") return;
		setSuggestions([]);
		setWords(null);
		if (result.kind === "not-understood") {
			setUndo(null);
			setMessage(
				`Not understood. ${result.reason} Your filters and search haven't changed.`,
			);
			setWords(text);
			return;
		}

		// Replaces, so nothing is left over from the last request.
		const changed =
			result.search !== filters.search ||
			clashFields.some(({ id, values }) =>
				values.some(
					(value) =>
						!!result.on[id]?.includes(value) !==
						!!filters.conditions[id]?.includes(value),
				),
			);
		setUndo(changed ? snapshot() : null);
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
				setUndo(undo ?? snapshot());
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
			search(words);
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
				<div className={styles.shellBody}>
					<ClashResults
						filters={manualFilters}
						layout="table"
						source="From River bridge"
						hideQuickFilter
						searchControl={
							<AskSearch
								filters={filters}
								apply={apply}
								search={search}
								inputRef={inputRef}
							/>
						}
						filterFeedback={
							<>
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
												<Button
													ref={undoRef}
													variant="text"
													startIcon={<Icon href={svgUndo} />}
													onClick={restore}
												>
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
													If accepted,{" "}
													{countIfAccepted({ filters, suggestion })} of{" "}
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
							</>
						}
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
	return countMatches(filters.scope, conditions, filters.search);
}

function countMatches(scope: string, conditions: Conditions, search: string) {
	const text = search.trim();
	return clashes.filter(
		(clash) =>
			isInSpan(clash, scope) &&
			(!text || matchesClash(clash, text)) &&
			clashFields.every(
				({ id, getValue }) =>
					!conditions[id] || conditions[id].includes(getValue(clash)),
			),
	).length;
}

interface AskSearchProps {
	filters: CollectionFilters<Clash>;
	apply: (request: string) => void;
	search: (text: string) => void;
	inputRef: React.RefObject<HTMLInputElement | null>;
}

function AskSearch({ filters, apply, search, inputRef }: AskSearchProps) {
	// Keep edits separate from the applied search until a choice is made.
	const [draft, setDraft] = React.useState<string | null>(null);
	const value = draft ?? filters.search;
	const text = value.trim();
	const terms = text
		.toLowerCase()
		.replaceAll("’", "'")
		.replace(/[.?!]+$/, "")
		.split(/\s+/);
	const options = examples
		.filter((example) => terms.every((term) => example.includes(term)))
		.map((request) => ({
			request,
			detail: text ? preview(request, filters.scope) : "",
		}));
	if (text) options.unshift({ request: "", detail: `Search for “${text}”` });

	return (
		<Autocomplete
			className={styles.askField}
			freeSolo
			openOnFocus
			selectOnFocus
			value={null}
			inputValue={value}
			options={options}
			filterOptions={(items) => items}
			getOptionLabel={(item) =>
				typeof item === "string" ? item : item.request || item.detail
			}
			groupBy={(item) =>
				!text
					? "Try asking"
					: item.request
						? "Suggested filters"
						: "Text search"
			}
			slotProps={{
				popper: { role: "region", "aria-label": "Search suggestions" },
			}}
			renderGroup={({ key, group, children }) => (
				<li key={key} role="presentation">
					<Typography
						aria-hidden
						className={styles.askGroup}
						variant="body-sm"
						color="textSecondary"
					>
						{group}
					</Typography>
					<ul role="group" aria-label={group} className={styles.askOptions}>
						{children}
					</ul>
				</li>
			)}
			onInputChange={(_, next, reason) => {
				if (reason === "input") setDraft(next);
				if (reason === "clear") {
					setDraft(null);
					if (filters.search) search("");
				}
			}}
			onClose={() => setDraft(null)}
			onBlur={() => setDraft(null)}
			onChange={(_, item) => {
				setDraft(null);
				if (item === null) return;
				if (typeof item === "string" || !item.request) search(text);
				else apply(item.request);
			}}
			renderOption={({ key, ...props }, item) => (
				<li key={key} {...props}>
					<span className={styles.askOption}>
						{item.request || item.detail}
						{item.request && item.detail && (
							<Typography
								render={<span />}
								variant="body-sm"
								color="textSecondary"
							>
								{item.detail}
							</Typography>
						)}
					</span>
				</li>
			)}
			renderInput={(params) => (
				<TextField
					{...params}
					inputRef={inputRef}
					label={
						<span className={appStyles.visuallyHidden}>
							Search or ask a question
						</span>
					}
					placeholder="Search or ask a question…"
					slotProps={{
						...params.slotProps,
						input: {
							...params.slotProps.input,
							startAdornment: (
								<InputAdornment position="start">
									<Icon href={svgSearch} />
								</InputAdornment>
							),
						},
					}}
				/>
			)}
		/>
	);
}

function preview(request: string, scope: string) {
	const result = interpret({ request });
	if (result.kind !== "understood")
		return result.kind === "not-understood" ? result.reason : "";
	const parts = clashFields
		.filter((field) => result.on[field.id])
		.map(
			(field) =>
				`${field.label}: ${describeValues(field, result.on[field.id])}`,
		);
	if (result.search) parts.push(`Search: ${result.search}`);
	const count = countMatches(scope, result.on, result.search);
	parts.push(`${count} ${count === 1 ? "result" : "results"}`);
	for (const suggestion of result.suggested)
		parts.push(`Optional: ${nameOf(suggestion)}`);
	return parts.join(" · ");
}
