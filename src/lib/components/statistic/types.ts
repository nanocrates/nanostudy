export type TooltipState = { text: string; x: number; y: number } | null;

export interface LegendItem {
  label: string;
  colour: string;
}

export interface LabelledValue {
  label: string;
  value: number;
}

export type ColouredSegment = LabelledValue & { colour: string };

export interface DayEntry {
  date: string;
  value: number;
}

export type HeatCell = DayEntry & { colour: string };
