export type TooltipState = { text: string; x: number; y: number } | null;

export type LegendItem = { label: string; colour: string };

export type LabelledValue = { label: string; value: number };

export type ColouredSegment = LabelledValue & { colour: string };

export type DayEntry = { date: string; value: number };

export type HeatCell = DayEntry & { colour: string };
