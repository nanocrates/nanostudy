import { getNow } from "#lib/common/clock";

const TIMER_END_TIME = new Date(1798977600000);

export function hasLaunched(): boolean {
    return getNow() >= TIMER_END_TIME;
}

export function getTimeUntilLaunch(): string {
    let msUntilDate = getNow().getTime() - TIMER_END_TIME.getTime();
    let durationUntilDate = Temporal.Duration.from({
        milliseconds: msUntilDate,
    });
    return durationUntilDate.toString();
}
