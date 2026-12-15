type LineAmount = { amount: number; quantity: number };

/** The part of a line amount that belongs to its first `units`, half up. */
const shareOfFirst = ({ amount, quantity }: LineAmount, units: number) =>
  Math.floor((2 * amount * units + quantity) / (2 * quantity));

/**
 * What refunding `units` more of a line gives back. Taken as the difference of
 * two cumulative shares, so partial refunds always add up to the line amount.
 */
export const calculateRefundShare = (
  line: LineAmount,
  refundedUnits: number,
  units: number,
) =>
  shareOfFirst(line, refundedUnits + units) - shareOfFirst(line, refundedUnits);
