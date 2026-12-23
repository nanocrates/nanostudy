import { getNow } from "#lib/common/clock.ts";
import type { DayEntry, HeatCell } from "./types";

const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

export function niceTicks(max: number, steps = 2): number[] {
    const safeMax = Math.max(max, 1);
    const ticks: number[] = [];
    for (let i = steps; i >= 0; i--) {
        ticks.push(Math.round((safeMax / steps) * i));
    }
    return ticks;
}

export function opacityForValue(value: number, max: number): string {
    if (value <= 0 || max <= 0) return "0";
    const ratio = Math.sqrt(Math.min(value / max, 1));
    return (0.25 + ratio * 0.75).toFixed(2);
}

export function buildCalendarWeeks(days: DayEntry[], fixedMax?: number) {
    if (!days.length)
        return { weeks: [] as (HeatCell | null)[][], months: [] as string[] };

    const map = new Map(days.map((d) => [d.date, d.value]));
    const sorted = days.map((d) => d.date).sort();
    const max = fixedMax ?? Math.max(...days.map((d) => d.value), 1);

    const firstDate = new Date(`${sorted[0]}T00:00:00Z`);
    const start = new Date(firstDate);
    const firstMondayOffset = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - firstMondayOffset);

    const end = new Date(`${sorted[sorted.length - 1]}T00:00:00Z`);
    const now = getNow();
    const today = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const last = end < today ? end : today;

    const weeks: (HeatCell | null)[][] = [];
    const months: string[] = [];

    for (let d = new Date(start); d <= last; d.setUTCDate(d.getUTCDate() + 1)) {
        const mondayDay = (d.getUTCDay() + 6) % 7; // Mon = 0, Sun = 6

        if (mondayDay === 0) {
            weeks.push([]);
            months.push(
                weeks.length === 1 || d.getUTCDate() <= 7
                    ? MONTHS[d.getUTCMonth()]
                    : "",
            );
        }

        if (d < firstDate) {
            weeks[weeks.length - 1].push(null);
            continue;
        }

        const date = d.toISOString().slice(0, 10);
        const value = map.get(date) ?? 0;
        weeks[weeks.length - 1].push({
            date,
            value,
            colour: opacityForValue(value, max),
        });
    }

    return { weeks, months };
}
