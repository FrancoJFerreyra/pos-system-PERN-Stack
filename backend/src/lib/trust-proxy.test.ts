import { afterEach, describe, expect, it } from "vitest";
import { getTrustProxyHops } from "./trust-proxy.js";

describe("getTrustProxyHops", () => {
  const previous = process.env.TRUST_PROXY_HOPS;

  afterEach(() => {
    if (previous === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = previous;
  });

  it.each([undefined, "", "  "])("trusts no proxy for %o", (value) => {
    if (value === undefined) delete process.env.TRUST_PROXY_HOPS;
    else process.env.TRUST_PROXY_HOPS = value;

    expect(getTrustProxyHops()).toBe(0);
  });

  it.each([
    ["0", 0],
    ["1", 1],
    [" 2 ", 2],
  ])("reads %o as a hop count", (value, hops) => {
    process.env.TRUST_PROXY_HOPS = value;

    expect(getTrustProxyHops()).toBe(hops);
  });

  it.each(["true", "false", "-1", "1.5", "loopback", "11"])(
    "rejects %o",
    (value) => {
      process.env.TRUST_PROXY_HOPS = value;

      expect(() => getTrustProxyHops()).toThrow("TRUST_PROXY_HOPS");
    },
  );
});
