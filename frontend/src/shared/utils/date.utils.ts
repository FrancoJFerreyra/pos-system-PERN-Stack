export const formatDateTime = (instant: string, language: string) =>
  new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(instant));

// Four-digit years only: while a year is typed it passes through "0002".
const DAY_PATTERN = /^[1-9]\d{3}-\d{2}-\d{2}$/;

/** Local midnight of a `YYYY-MM-DD` day, or `null` if there is no such day. */
const startOfDay = (day: string) => {
  if (!DAY_PATTERN.test(day)) return null;
  const date = new Date(`${day}T00:00:00`);
  const exists = date.getDate() === Number(day.slice(-2));
  return exists ? date : null;
};

/**
 * The instants the API expects for whole local days: `from` inclusive and `to`
 * exclusive, so the last day is included entirely.
 */
export const dayRangeToInstants = (fromDay: string, toDay: string) => {
  const from = startOfDay(fromDay);
  const to = startOfDay(toDay);
  to?.setDate(to.getDate() + 1);
  return {
    ...(from && { from: from.toISOString() }),
    ...(to && { to: to.toISOString() }),
  };
};
