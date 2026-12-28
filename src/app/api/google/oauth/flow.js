import { NextResponse } from "next/server";

// Relative locations keep the browser on the public host behind the reverse proxy.
export function panelRedirect(code) {
  const location = code ? `/otomasyon?google=${code}` : "/giris?next=/otomasyon";
  return new NextResponse(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

export function stateCookie(state) {
  if (!/^(?:invoice\.)?[A-Za-z0-9_-]{43}$/.test(state ?? "")) return null;
  return `flywork_google_oauth_${state}`;
}

export function setState(response, name, value) {
  response.cookies.set(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google/oauth",
    maxAge: value ? 600 : 0,
  });
}
