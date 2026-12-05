import { Request, Response } from "express";
import { isCookieSecure } from "@/lib/auth-config.js";

const REFRESH_COOKIE_NAME = "refresh_token";

/** Setting and clearing must agree, or the browser keeps the old cookie. */
const cookieOptions = () => ({
  httpOnly: true, // out of reach of JavaScript
  secure: isCookieSecure(), // HTTPS only
  sameSite: "strict" as const, // never sent on requests started by other sites
  path: "/api/auth", // not attached to the rest of the API
});

export function setRefreshCookie(res: Response, token: string, expires: Date) {
  res.cookie(REFRESH_COOKIE_NAME, token, { ...cookieOptions(), expires });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions());
}

/** Our token is base64url, so the raw cookie value needs no decoding. */
export function readRefreshCookie(req: Pick<Request, "headers">) {
  const prefix = `${REFRESH_COOKIE_NAME}=`;
  const cookie = (req.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return cookie?.slice(prefix.length) ?? "";
}
