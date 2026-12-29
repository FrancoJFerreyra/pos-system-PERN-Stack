const MAX_HOPS = 10;

/**
 * How many proxies stand in front of the server, from `TRUST_PROXY_HOPS`.
 * A count and never `true`: trusting every hop lets a client choose its own
 * address through `X-Forwarded-For` and dodge the login rate limit.
 */
export const getTrustProxyHops = () => {
  const value = process.env.TRUST_PROXY_HOPS?.trim();
  if (!value) return 0;
  if (!/^\d+$/.test(value) || Number(value) > MAX_HOPS) {
    throw new Error(
      `TRUST_PROXY_HOPS must be a whole number from 0 to ${MAX_HOPS}.`,
    );
  }
  return Number(value);
};
