// @vitest-environment node
import { expect, it, vi } from "vitest";
import { withDatabase } from "@/server/db";
import { moveWorkTask } from "@/server/services/work";

vi.mock("@/server/db", () => ({ withDatabase: vi.fn() }));
vi.mock("@/server/services/alerts", () => ({ settleAlerts: vi.fn() }));

function fixture() {
  const task = { id: "card", column: "DOING", spaceId: "space", assignees: [{ userId: "me" }], revisions: [] };
  const db = {
    workTask: {
      findMany: async () => [task, { ...task, id: "other" }],
      findUnique: async () => task,
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    workTaskMove: { create: vi.fn() },
    workSession: {
      findMany: vi.fn().mockResolvedValue([{ id: "session", pausedAt: new Date(Date.now() - 60000) }]),
      updateMany: vi.fn(),
    },
    $transaction: async (ops) => Promise.all(ops),
  };
  withDatabase.mockImplementationOnce((run) => run(db));
  return db;
}

const move = (role, column, finishSession = false) => moveWorkTask(
  { role, id: "me" }, { taskId: "card", column, orderedIds: ["card", "other"], finishSession },
);

it("accepts revision without items and does not move stale siblings", async () => {
  const db = fixture();
  await move("ADMIN", "REVISION");
  expect(db.workTask.updateMany).toHaveBeenCalledWith({
    where: { id: "other", column: "REVISION" }, data: { sortOrder: 1 },
  });
  expect(db.workTask.update.mock.calls[0][0].data.revisionCount).toEqual({ increment: 1 });
});

it("excludes the current pause from completed work", async () => {
  const db = fixture();
  await move("ADMIN", "DONE", true);
  const { data } = db.workSession.updateMany.mock.calls[0][0];
  expect(data.done).toBe(true);
  expect(data.pausedAt).toBeNull();
  expect(data.pausedMs.increment).toBeGreaterThanOrEqual(60000);
  expect(db.workTask.update.mock.calls[0][0].data.completed).toBe(true);
});

it("only finishes the employee's own timer when submitting for review", async () => {
  const db = fixture();
  await move("EMPLOYEE", "REVIEW", true);
  expect(db.workSession.findMany.mock.calls[0][0].where).toEqual({ taskId: "card", endedAt: null, userId: "me" });
});

it("retains manager approval for final completion", async () => {
  const db = fixture();
  await expect(move("EMPLOYEE", "DONE", true)).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(db.workSession.updateMany).not.toHaveBeenCalled();
});
