import type { DayEntry, HeatCell } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function niceTicks(max: number, steps = 2): number[] {
    const safeMax = Math.max(max, 1);
    const ticks: number[] = [];
    for (let i = steps; i >= 0; i--) {
        ticks.push(Math.round((safeMax / steps) * i));
    }
    return ticks;
}

export function colourForValue(value: number, max: number, scale: string[]): string {
    if (value <= 0 || max <= 0) return scale[0];
    const index = Math.ceil((value / max) * (scale.length - 1));
    return scale[Math.min(index, scale.length - 1)];
}

export function buildCalendarWeeks(days: DayEntry[], scale: string[]) {
    if (!days.length) return { weeks: [] as HeatCell[][], months: [] as string[] };

    const map = new Map(days.map((d) => [d.date, d.value]));
    const sorted = days.map((d) => d.date).sort();
    const max = Math.max(...days.map((d) => d.value), 1);

    const start = new Date(`${sorted[0]}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - start.getUTCDay());

    const end = new Date(`${sorted[sorted.length - 1]}T00:00:00Z`);
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const last = end < today ? end : today;

    const weeks: HeatCell[][] = [];
    const months: string[] = [];

    for (let d = new Date(start); d <= last; d.setUTCDate(d.getUTCDate() + 1)) {
        if (d.getUTCDay() === 0) {
            weeks.push([]);
            months.push(weeks.length === 1 || d.getUTCDate() <= 7 ? MONTHS[d.getUTCMonth()] : '');
        }
        const date = d.toISOString().slice(0, 10);
        const value = map.get(date) ?? 0;
        weeks[weeks.length - 1].push({ date, value, colour: colourForValue(value, max, scale) });
    }

    return { weeks, months };
}
