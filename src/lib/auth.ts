import { cookies } from "next/headers";

export const GOOGLE_ACCESS_TOKEN_COOKIE = "deck_google_access_token";
export const GOOGLE_REFRESH_TOKEN_COOKIE = "deck_google_refresh_token";

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7, // 7 days
};

const REFRESH_COOKIE_OPTIONS = { ...COOKIE_OPTIONS, maxAge: 60 * 60 * 24 * 30 };

/**
 * Get the Google access token from the request cookie (server-side).
 */
export async function getAccessToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(GOOGLE_ACCESS_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Set the Google access token in the response (server-side).
 */
export async function setAccessTokenCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(GOOGLE_ACCESS_TOKEN_COOKIE, token, COOKIE_OPTIONS);
}

/**
 * Set the Google refresh token in the response (server-side).
 */
export async function setRefreshTokenCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(GOOGLE_REFRESH_TOKEN_COOKIE, token, REFRESH_COOKIE_OPTIONS);
}

/**
 * Get the Google refresh token from the request cookie (server-side).
 */
export async function getRefreshToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(GOOGLE_REFRESH_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Returns a valid access token: refreshes using refresh_token if present, otherwise returns stored access token.
 * When a refresh_token exists but refresh fails, returns null so the user is prompted to sign in again.
 */
export async function getValidAccessToken(): Promise<string | null> {
  const store = await cookies();
  const refreshToken = store.get(GOOGLE_REFRESH_TOKEN_COOKIE)?.value ?? null;
  const accessToken = store.get(GOOGLE_ACCESS_TOKEN_COOKIE)?.value ?? null;

  if (refreshToken) {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
    if (clientId && clientSecret) {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
      });
      const res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (res.ok) {
        const data = (await res.json()) as { access_token?: string };
        const newAccessToken = data.access_token;
        if (newAccessToken) {
          await setAccessTokenCookie(newAccessToken);
          return newAccessToken;
        }
      }
      // Have refresh_token but refresh failed — don't use stale access token
      return null;
    }
  }

  return accessToken;
}
