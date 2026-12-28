import { NextResponse } from "next/server";
import { assertCan } from "@/server/auth/permissions";
import { readCurrentUser } from "@/server/auth/session";
import { AppError } from "@/server/errors";
import { prepareGoogleConnect } from "@/server/services/googleLink";
import { panelRedirect, setState, stateCookie } from "../flow";

export async function GET(request) {
  const user = await readCurrentUser();
  if (!user) {
    return panelRedirect();
  }
  try {
    assertCan(user, "automation:write");
    const { url, state } = prepareGoogleConnect(user, new URL(request.url).searchParams.get("purpose") === "invoice");
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", "no-store");
    setState(response, stateCookie(state), state);
    return response;
  } catch (error) {
    if (error instanceof AppError && error.code === "FORBIDDEN") {
      return panelRedirect("yetki");
    }
    return panelRedirect("ayar");
  }
}
