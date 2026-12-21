import { expect, it, vi } from "vitest";
import { createUser } from "@/server/services/users";
import { withDatabase } from "@/server/db";

vi.mock("@/server/db", () => ({ withDatabase: vi.fn() }));

it.each([
  [true, false, true],
  [false, false, false],
  [false, true, false],
  [true, true, false],
])("email reuse for hidden=%s active=%s", async (hidden, active, reusable) => {
  const email = "team@example.com";
  const original = { id: "old", email, hidden, active };
  const user = {
    updateMany: async ({ where, data }) => {
      expect(where.email).toBe(email);
      if (Object.entries(where).every(([key, value]) => original[key] === value)) {
        Object.assign(original, data);
      }
    },
    create: async ({ data }) => {
      if (original.email === data.email) throw new Error("duplicate");
      return { id: "new", email: data.email };
    },
  };
  withDatabase.mockImplementationOnce((run) => run({ $transaction: (work) => work({ user }) }));
  const result = createUser({ role: "ADMIN" }, {
    email: email.toUpperCase(), name: "New user", password: "Example123!",
  });
  if (reusable) {
    await expect(result).resolves.toEqual({ id: "new", email });
    expect(original).toEqual({ id: "old", hidden, active, email: expect.stringMatching(/@example\.invalid$/) });
  } else {
    await expect(result).rejects.toThrow("duplicate");
    expect(original.email).toBe(email);
  }
});
