import { Response } from "express";
import { isCookieSecure } from "@/lib/auth-config.js";

const REFRESH_COOKIE_NAME = "refresh_token";

export function setRefreshCookie(res: Response, token: string, expires: Date) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true, // out of reach of JavaScript
    secure: isCookieSecure(), // HTTPS only
    sameSite: "strict", // never sent on requests started by other sites
    path: "/api/auth", // not attached to the rest of the API
    expires,
  });
}
