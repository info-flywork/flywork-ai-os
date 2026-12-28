import { expect, it, vi } from "vitest";
import { GET as start } from "@/app/api/google/oauth/start/route";
import { GET as callback } from "@/app/api/google/oauth/callback/route";
import { finishGoogleConnect } from "@/server/services/googleLink";

const jar = vi.hoisted(() => new Map());
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("@/server/auth/session", () => ({ readCurrentUser: async () => ({ id: "admin" }) }));
vi.mock("@/server/auth/permissions", () => ({ assertCan: vi.fn() }));
vi.mock("@/server/services/googleLink", () => ({
  prepareGoogleConnect: vi.fn(),
  finishGoogleConnect: vi.fn(),
}));
import { prepareGoogleConnect } from "@/server/services/googleLink";

it("keeps concurrent invoice attempts separate and redirects on the browser host", async () => {
  const base = "http://localhost:3064/api/google/oauth/";
  const state = "invoice." + "a".repeat(43);
  for (const value of [state, "invoice." + "b".repeat(43)]) {
    prepareGoogleConnect.mockReturnValueOnce({ state: value, url: "https://accounts.google.com/" });
    const response = await start(new Request(base + "start?purpose=invoice"));
    const [cookie] = response.cookies.getAll();
    jar.set(cookie.name, cookie);
  }
  expect(jar.size).toBe(2);
  const invalid = await callback(new Request(base + "callback?code=test&state=" + "c".repeat(43)));
  expect(invalid.headers.get("location")).toBe("/otomasyon?google=durum");
  expect(finishGoogleConnect).not.toHaveBeenCalled();
  const valid = await callback(new Request(base + "callback?code=test&state=" + state));
  expect(valid.headers.get("location")).toBe("/otomasyon?google=fatura");
  expect(valid.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(finishGoogleConnect).toHaveBeenCalledWith({ id: "admin" }, "test", true);
});
