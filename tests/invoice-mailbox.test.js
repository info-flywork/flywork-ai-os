// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { connectFromAuthorizationCode } from "@/server/google/account";
import { GMAIL_READONLY_SCOPE, INVOICE_EMAIL } from "@/server/google/config";
import { runInvoiceScan } from "@/server/automation/handlers";
import { importGmailInvoices } from "@/server/google/invoices";
import { prepareGoogleConnect } from "@/server/services/googleLink";

afterEach(() => vi.unstubAllEnvs());

it("requests only Gmail read access for the invoice mailbox", () => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "test");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost/callback");
  const { url, state } = prepareGoogleConnect({ role: "ADMIN" }, true);
  const params = new URL(url).searchParams;
  expect(params.get("scope")).toBe(GMAIL_READONLY_SCOPE);
  expect(params.get("login_hint")).toBe("info@fly-work.com");
  expect(state).toMatch(/^invoice\./);
  expect(params.get("state")).toBe(state);
});

it.each([INVOICE_EMAIL, "tunahan@fly-work.com"])("validates Google profile %s before saving", async (emailAddress) => {
  vi.stubEnv("SESSION_SECRET", "x".repeat(40));
  const db = { googleAccount: { upsert: vi.fn() } };
  const api = vi.fn().mockResolvedValueOnce(Response.json({
    access_token: "test", refresh_token: "test", expires_in: 3600, scope: GMAIL_READONLY_SCOPE,
  })).mockResolvedValueOnce(Response.json({ emailAddress }));
  const result = connectFromAuthorizationCode(db, { code: "code", invoice: true }, api, {
    configured: true, clientId: "test", clientSecret: "test", redirectUri: "http://localhost/callback",
  });
  if (emailAddress === INVOICE_EMAIL) {
    await expect(result).resolves.toEqual({ email: INVOICE_EMAIL });
    expect(db.googleAccount.upsert.mock.calls[0][0].where).toEqual({ id: "invoices" });
  } else {
    await expect(result).rejects.toMatchObject({ code: "WRONG_MAILBOX" });
    expect(db.googleAccount.upsert).not.toHaveBeenCalled();
  }
});

it("never scans the previous mailbox", async () => {
  const findUnique = vi.fn().mockResolvedValue({ status: "CONNECTED", email: "tunahan@fly-work.com" });
  const gmail = { listMessages: vi.fn() };
  const result = await runInvoiceScan({ googleAccount: { findUnique } }, { gmail });
  expect(findUnique).toHaveBeenCalledWith({ where: { id: "invoices" } });
  expect(result.state).toBe("WAITING_CONNECTION");
  expect(gmail.listMessages).not.toHaveBeenCalled();
});

it("does not query payment notifications in invoice-only mode", async () => {
  const gmail = { listMessages: vi.fn().mockResolvedValue({ messages: [] }), readMessageText: vi.fn() };
  await importGmailInvoices({}, gmail, { autoRule: {}, invoicesOnly: true });
  expect(gmail.listMessages).toHaveBeenCalledTimes(1);
  expect(gmail.listMessages.mock.calls[0][0]).toContain("filename:pdf");
});

it("uses a short per-message key while downloading with the full Gmail ID", async () => {
  const raw = "a".repeat(400);
  const gmail = {
    listMessages: async () => ({ messages: [{ id: "msg" }] }),
    listPdfAttachments: async () => ({ attachments: [{ filename: "a.pdf", attachmentId: raw, partId: "1" }] }),
    getAttachment: vi.fn().mockResolvedValue(Buffer.from("invalid")),
  };
  const gmailProcessedItem = { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() };
  await importGmailInvoices({ gmailProcessedItem }, gmail, { autoRule: {}, invoicesOnly: true });
  expect(gmail.getAttachment).toHaveBeenCalledWith("msg", raw);
  expect(gmailProcessedItem.create.mock.calls[0][0].data.attachmentId).toBe("part:1");
});
