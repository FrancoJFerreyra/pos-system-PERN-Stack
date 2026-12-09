/**
 * The access token lives only in memory: a page reload drops it and the
 * session is restored through the refresh cookie, so no script can read a
 * long-lived credential from storage.
 */
let accessToken: string | null = null;

export const getAccessToken = () => accessToken;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
