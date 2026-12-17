/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
import * as React from "react";
import { createPortal } from "react-dom";
import Autocomplete from "@mui/material/Autocomplete";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Popper from "@mui/material/Popper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { svgDismissCircle } from "@stratakit/icons/dismiss-circle";
import { svgSearch } from "@stratakit/icons/search";
import { Icon } from "@stratakit/mui";
import { Key, renderGroup, renderRow } from "./rows.tsx";

import type { PopperProps } from "@mui/material/Popper";
import type { Row } from "./rows.tsx";

import appStyles from "../App.module.css";
import styles from "./search.module.css";

interface SearchBoxProps {
	text: string;
	onTextChange: (text: string) => void;
	rows: Row[];
	/** Shown, and announced, in place of the rows when there are none. */
	emptyMessage: React.ReactNode;
	/** Whether Enter opens the first row without pressing down first. */
	highlightFirst: boolean;
	/**
	 * An element that always shows the list, or null until it exists. Leave out for
	 * a list that opens under the box.
	 */
	listContainer?: HTMLElement | null;
	/** Whether the box says that `/` lists filters. */
	slashHint?: boolean;
	onEscape?: () => void;
	inputRef?: React.Ref<HTMLInputElement>;
	autoFocus?: boolean;
}

/**
 * A search box and the list it controls. Autocomplete handles the keys and the
 * highlight, and focus stays in the box.
 *
 * The rows are already filtered, and picking one is an action, not a value. So
 * Autocomplete never has a value, and never changes the text by itself.
 */
export function SearchBox(props: SearchBoxProps) {
	const {
		text,
		onTextChange,
		rows,
		emptyMessage,
		highlightFirst,
		listContainer,
		slashHint = false,
		onEscape,
		inputRef,
		autoFocus,
	} = props;
	const hintId = React.useId();
	const label = "Search this project";
	const inPanel = listContainer !== undefined;

	return (
		<Autocomplete<Row>
			className={styles.box}
			options={rows}
			value={null}
			onChange={(_, row) => row?.onPick()}
			inputValue={text}
			onInputChange={(_, next, reason) => {
				if (reason === "input" || reason === "clear") onTextChange(next);
			}}
			// Names repeat, and Autocomplete tells options apart by their label.
			getOptionLabel={(row) => row.key}
			filterOptions={(options) => options}
			groupBy={rows[0]?.group ? (row) => row.group ?? "" : undefined}
			renderOption={renderRow}
			renderGroup={renderGroup}
			noOptionsText={emptyMessage}
			autoHighlight={highlightFirst}
			clearOnBlur={false}
			selectOnFocus={false}
			handleHomeEndKeys={false}
			forcePopupIcon={false}
			{...(inPanel
				? {
						open: true,
						disableCloseOnSelect: true,
						onClose: (_, reason) => {
							// Autocomplete keeps this key from the dialog.
							if (reason === "escape") onEscape?.();
						},
						slots: { popper: ListInPanel, paper: PlainPaper },
						slotProps: { popper: { container: listContainer } },
					}
				: {
						openOnFocus: true,
						slots: { popper: WidePopper },
					})}
			renderInput={(params) => (
				<TextField
					{...params}
					label={<span className={appStyles.visuallyHidden}>{label}</span>}
					placeholder={slashHint ? undefined : `${label}…`}
					inputRef={inputRef}
					autoFocus={autoFocus}
					slotProps={{
						...params.slotProps,
						htmlInput: {
							...params.slotProps.htmlInput,
							"aria-describedby": slashHint ? hintId : undefined,
							enterKeyHint: "search",
						},
						input: {
							...params.slotProps.input,
							// StrataKit's element is for chips. It takes the box out of the page for
							// a moment when it first shows, and Chromium loses what you type then.
							component: "div",
							startAdornment: (
								<InputAdornment position="start" className={styles.boxStart}>
									<Icon href={svgSearch} />
									{slashHint && !text && (
										// A placeholder can't hold a drawn key, so this lies over the box.
										<Typography
											render={<span />}
											aria-hidden
											className={styles.hint}
										>
											Search this project, or type <Key>/</Key> to filter
										</Typography>
									)}
								</InputAdornment>
							),
							endAdornment: (
								<>
									{text && (
										<InputAdornment position="end" className={styles.boxEnd}>
											<IconButton
												label="Clear search"
												size="small"
												// Enter would otherwise open the highlighted row.
												onKeyDown={(event) => {
													if (event.key !== "Escape") event.stopPropagation();
												}}
												// Autocomplete moves focus back to the box.
												onClick={() => onTextChange("")}
											>
												<Icon href={svgDismissCircle} />
											</IconButton>
										</InputAdornment>
									)}
									{slashHint && (
										<span id={hintId} hidden>
											Type slash to filter
										</span>
									)}
								</>
							),
						},
					}}
				/>
			)}
		/>
	);
}

/** Opens under the box, but is as wide as the app around it. */
function WidePopper(props: PopperProps) {
	const { anchorEl, style, ...rest } = props;
	const box = typeof anchorEl === "function" ? anchorEl() : anchorEl;
	const shell =
		box instanceof Element ? box.closest("[data-search-shell]") : null;
	if (!(box instanceof Element) || !shell) {
		return <Popper {...rest} anchorEl={anchorEl} style={style} />;
	}
	const area = shell.getBoundingClientRect();
	const virtualAnchor = {
		getBoundingClientRect: () =>
			new DOMRect(
				area.left,
				box.getBoundingClientRect().top,
				area.width,
				box.getBoundingClientRect().height,
			),
	};
	return (
		<Popper
			{...rest}
			anchorEl={virtualAnchor}
			style={{ ...style, width: area.width }}
		/>
	);
}

/** Puts the list inside the panel, where a popper would float it over the page. */
function ListInPanel(props: PopperProps) {
	const { container, children } = props;
	return container instanceof Element
		? createPortal(children as React.ReactNode, container)
		: null;
}

function PlainPaper(props: { children?: React.ReactNode }) {
	return <div className={styles.listPaper}>{props.children}</div>;
}
