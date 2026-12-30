import { dev } from "$app/env";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
let dayOffset = 270;

export const setDayOffset = (days: number) => {
  if (dev) {
    dayOffset = days;
  }
};

export const getNow = () => {
  if (!dev || dayOffset === 0) {
    return new Date();
  }
  return new Date(Date.now() + dayOffset * MS_PER_DAY);
};
