import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  COOKIE_OPTIONS,
  GOOGLE_ACCESS_TOKEN_COOKIE,
  GOOGLE_REFRESH_TOKEN_COOKIE,
  setAccessTokenCookie,
} from "@/lib/auth";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const GOOGLE_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:3000/api/auth/callback";

/**
 * GET /api/auth/callback?code=...&state=...
 * Exchanges the authorization code for tokens and stores the access token in a cookie, then redirects to state (returnUrl).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const returnUrl = state ? decodeURIComponent(state) : "/";

  if (!code) {
    return NextResponse.redirect(new URL("/?error=missing_code", request.url));
  }

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/?error=config", request.url));
  }

  const body = new URLSearchParams({
    code,
    client_id: GOOGLE_CLIENT_ID,
    client_secret: GOOGLE_CLIENT_SECRET,
    redirect_uri: GOOGLE_REDIRECT_URI,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.text();
    console.error("Google token exchange failed:", err);
    return NextResponse.redirect(new URL("/?error=token_exchange", request.url));
  }

  const tokens = (await tokenRes.json()) as { access_token?: string; refresh_token?: string };
  const accessToken = tokens.access_token;
  if (!accessToken) {
    return NextResponse.redirect(new URL("/?error=no_token", request.url));
  }

  await setAccessTokenCookie(accessToken);
  if (tokens.refresh_token) {
    const store = await cookies();
    store.set(GOOGLE_REFRESH_TOKEN_COOKIE, tokens.refresh_token, {
      ...COOKIE_OPTIONS,
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  const base = new URL(request.url).origin;
  const redirectTo = returnUrl.startsWith("http") ? returnUrl : `${base}${returnUrl}`;
  return NextResponse.redirect(redirectTo);
}
