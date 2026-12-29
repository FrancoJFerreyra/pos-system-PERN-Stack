const toTwoDigits = (value: number) => String(value).padStart(2, "0");

/** The hour of a day as shown on a chart: `9` is `09:00`. */
export const formatHour = (hour: number) => `${toTwoDigits(hour)}:00`;

/** Same width for every day, so the axis drops labels evenly. */
export const formatDay = (day: number) => toTwoDigits(day);
