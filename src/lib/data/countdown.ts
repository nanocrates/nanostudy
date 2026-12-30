import { getNow } from "#lib/common/clock";

const TIMER_END_TIME = new Date(1_798_977_600_000);

export function hasLaunched(): boolean {
    return getNow() >= TIMER_END_TIME;
}

export function getTimeUntilLaunch(): string {
    const msUntilDate = getNow().getTime() - TIMER_END_TIME.getTime(),
     durationUntilDate = Temporal.Duration.from({
        milliseconds: msUntilDate,
    });
    return durationUntilDate.toString();
}
