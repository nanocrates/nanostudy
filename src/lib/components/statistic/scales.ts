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
    const safeMax = Math.max(max, 1),
     ticks: number[] = [];
    for (let i = steps; i >= 0; i -= 1) {
        ticks.push(Math.round((safeMax / steps) * i));
    }
    return ticks;
}

export function opacityForValue(value: number, max: number): string {
    if (value <= 0 || max <= 0) {return "0";}
    const ratio = Math.sqrt(Math.min(value / max, 1));
    return (0.25 + ratio * 0.75).toFixed(2);
}

export function buildCalendarWeeks(days: DayEntry[], fixedMax?: number) {
    if (days.length === 0)
        {return { months: [] as string[], weeks: [] as (HeatCell | null)[][] };}

    const map = new Map(days.map((d) => [d.date, d.value])),
     sorted = days.map((d) => d.date).toSorted(),
     max = fixedMax ?? Math.max(...days.map((d) => d.value), 1),

     firstDate = new Date(`${sorted[0]}T00:00:00Z`),
     start = new Date(firstDate),
     firstMondayOffset = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - firstMondayOffset);

    const end = new Date(`${sorted.at(-1)}T00:00:00Z`),
     now = getNow(),
     today = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    ),
     last = end < today ? end : today,

     weeks: (HeatCell | null)[][] = [],
     months: string[] = [];

    for (const d = new Date(start); d <= last; d.setUTCDate(d.getUTCDate() + 1)) {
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
            weeks.at(-1).push(undefined);
            continue;
        }

        const date = d.toISOString().slice(0, 10),
         value = map.get(date) ?? 0;
        weeks.at(-1).push({
            colour: opacityForValue(value, max),
            date,
            value,
        });
    }

    return { months, weeks };
}
