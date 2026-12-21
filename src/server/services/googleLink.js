import "server-only";
import { INVOICE_ACCOUNT_ID, INVOICE_EMAIL, GMAIL_READONLY_SCOPE } from "@/server/google/config";
import { assertCan } from "@/server/auth/permissions";
import { withDatabase } from "@/server/db";
import { connectFromAuthorizationCode, disconnectGoogle } from "@/server/google/account";
import { buildAuthorizationUrl, createOAuthState } from "@/server/google/oauth";

export function prepareGoogleConnect(actor, invoice = false) {
  assertCan(actor, "automation:write");
  const state = (invoice ? "invoice." : "") + createOAuthState();
  const url = new URL(buildAuthorizationUrl(state));
  if (invoice) {
    url.searchParams.set("login_hint", INVOICE_EMAIL);
    url.searchParams.set("scope", GMAIL_READONLY_SCOPE);
  }
  return { url: url.toString(), state };
}

export async function finishGoogleConnect(actor, code, invoice = false) {
  assertCan(actor, "automation:write");
  return withDatabase((db) => connectFromAuthorizationCode(db, { code, invoice, connectedById: actor.id }));
}

export async function disconnectGoogleAccount(actor, invoice = false) {
  assertCan(actor, "automation:write");
  return withDatabase((db) => disconnectGoogle(db, fetch, invoice ? INVOICE_ACCOUNT_ID : undefined));
}
