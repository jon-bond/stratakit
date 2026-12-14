/*---------------------------------------------------------------------------------------------
 * Copyright (c) Bentley Systems, Incorporated. All rights reserved.
 * See LICENSE.md in the project root for license terms and full copyright notice.
 *--------------------------------------------------------------------------------------------*/
export interface Model {
	/** Unique across every level, because selection and expansion are keyed by it. */
	id: string;
	name: string;
	status: "Approved" | "Draft" | "In review";
	elements: number;
	/** ISO date, so it sorts correctly as text. */
	modified: string;
	subRows?: Model[];
}

/** One branch, six levels deep, to show what each indent costs in width. */
export const deepModels: Model[] = [
	["structural", "Structural model", 1284],
	["columns", "Columns", 412],
	["steel-columns", "Steel columns", 144],
	["storey-2", "Storey 2", 36],
	["column-c14", "Column C-14", 12],
	["bolts", "Bolts", 8],
].reduceRight<Model[]>(
	(subRows, [id, name, elements]) => [
		{
			id: String(id),
			name: String(name),
			status: "Approved",
			elements: Number(elements),
			modified: "2026-12-08",
			subRows,
		},
	],
	[],
);

export const models: Model[] = [
	{
		id: "architectural",
		name: "Architectural model",
		status: "Draft",
		elements: 2105,
		modified: "2026-12-10",
		subRows: [
			{
				id: "walls",
				name: "Walls",
				status: "Draft",
				elements: 1320,
				modified: "2026-12-10",
			},
			{
				id: "doors",
				name: "Doors",
				status: "In review",
				elements: 785,
				modified: "2026-12-04",
			},
		],
	},
	{
		id: "structural",
		name: "Structural model",
		status: "Approved",
		elements: 1284,
		modified: "2026-12-08",
		subRows: [
			{
				id: "foundations",
				name: "Foundations",
				status: "Draft",
				elements: 476,
				modified: "2026-12-05",
			},
			{
				id: "beams",
				name: "Beams",
				status: "Approved",
				elements: 396,
				modified: "2026-12-02",
				subRows: [
					{
						id: "primary-beams",
						name: "Primary beams",
						status: "Approved",
						elements: 156,
						modified: "2026-12-02",
					},
					{
						id: "secondary-beams",
						name: "Secondary beams",
						status: "Approved",
						elements: 240,
						modified: "2026-11-30",
					},
				],
			},
			{
				id: "columns",
				name: "Columns",
				status: "Approved",
				elements: 412,
				modified: "2026-12-08",
				subRows: [
					{
						id: "steel-columns",
						name: "Steel columns",
						status: "Approved",
						elements: 144,
						modified: "2026-11-27",
					},
					{
						id: "concrete-columns",
						name: "Concrete columns",
						status: "Approved",
						elements: 268,
						modified: "2026-12-08",
					},
				],
			},
		],
	},
	{
		id: "mechanical",
		name: "Mechanical model",
		status: "In review",
		elements: 968,
		modified: "2026-12-01",
		subRows: [
			{
				id: "ducts",
				name: "Ducts",
				status: "In review",
				elements: 610,
				modified: "2026-12-01",
			},
			{
				id: "pipes",
				name: "Pipes",
				status: "Approved",
				elements: 358,
				modified: "2026-11-25",
			},
		],
	},
];
