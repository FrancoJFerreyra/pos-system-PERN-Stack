/** The `cash` locale key that names a drawer difference. */
export const differenceKey = (difference: number) => {
  if (difference === 0) return "summary.balanced";
  return difference < 0 ? "summary.shortage" : "summary.surplus";
};
