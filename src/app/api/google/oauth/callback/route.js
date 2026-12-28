import { cookies } from "next/headers";
import { assertCan } from "@/server/auth/permissions";
import { readCurrentUser } from "@/server/auth/session";
import { finishGoogleConnect } from "@/server/services/googleLink";
import { oauthStatesMatch } from "@/server/google/oauth";
import { panelRedirect, setState, stateCookie } from "../flow";

export async function GET(request) {
  const user = await readCurrentUser();
  if (!user) {
    return panelRedirect();
  }
  try {
    assertCan(user, "automation:write");
  } catch {
    return panelRedirect("yetki");
  }

  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const name = stateCookie(state);
  const expected = name && (await cookies()).get(name)?.value;
  function finish(result) {
    const response = panelRedirect(result);
    if (name) setState(response, name, "");
    return response;
  }
  if (oauthError) {
    return finish("red");
  }
  if (!code || !state || !expected || !oauthStatesMatch(expected, state)) {
    return finish("durum");
  }
  try {
    const invoice = state.startsWith("invoice.");
    await finishGoogleConnect(user, code, invoice);
    if (invoice) return finish("fatura");
    return finish("baglandi");
  } catch (error) {
    if (error?.code === "WRONG_MAILBOX") return finish("hesap");
    return finish("hata");
  }
}
