import React from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import WorkBoard from "@/components/work/WorkBoard";
import { moveTaskAction, setWorkFocusAction } from "@/app/(panel)/is-takibi/actions";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/client/refreshQuiet", () => ({ refreshQuiet: vi.fn() }));
vi.mock("@/app/(panel)/is-takibi/actions", () => ({
  moveTaskAction: vi.fn(), setWorkFocusAction: vi.fn(),
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

function board(role = "ADMIN") {
  const tasks = ["Alpha", "Beta"].map((id, sortOrder) => ({
    id, title: id, column: "DOING", spaceId: "s", assigneeIds: ["me"],
    dueOn: "2026-12-24", sortOrder, revisions: [], comments: [], images: [], links: [],
  }));
  const data = {
    tasks, viewerId: "me", viewerRole: role, today: "2026-12-21", now: "2026-12-21T12:00:00Z",
    people: [{ id: "me", name: "Tester" }], spaces: [{ id: "s", name: "Test" }],
    day: { now: [], paused: [] },
  };
  return render(<WorkBoard data={data} />);
}

const column = name => screen.getByText(name).closest("section");
const card = title => screen.getByText(title).closest("article");
function drag(title, target) {
  const source = card(title);
  const dataTransfer = { setData: vi.fn() };
  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.drop(column(target), { dataTransfer });
  fireEvent.dragEnd(source);
}

it("shows both moves immediately and saves them in order without a revision prompt", async () => {
  const first = Promise.withResolvers();
  moveTaskAction.mockReturnValueOnce(first.promise).mockResolvedValue({ ok: true });
  board();
  drag("Alpha", "Revize Ediliyor");
  drag("Beta", "Revize Ediliyor");
  expect(column("Revize Ediliyor").querySelectorAll("article")).toHaveLength(2);
  expect(screen.queryByRole("dialog")).toBeNull();
  await act(async () => {});
  expect(moveTaskAction).toHaveBeenCalledTimes(1);
  await act(async () => first.resolve({ ok: true }));
  expect(moveTaskAction.mock.calls[1][0].orderedIds).toEqual(["Alpha", "Beta"]);
});

it("restores only the failed card", async () => {
  moveTaskAction.mockResolvedValueOnce({ ok: false, message: "Hata" }).mockResolvedValue({ ok: true });
  board();
  drag("Alpha", "Revize Ediliyor");
  drag("Beta", "Kontrol Ediliyor");
  await act(async () => {});
  expect(column("Yapılıyor").contains(card("Alpha"))).toBe(true);
  expect(column("Kontrol Ediliyor").contains(card("Beta"))).toBe(true);
});

it.each([["ADMIN", "DONE", "Tamamlandı"], ["EMPLOYEE", "REVIEW", "Kontrol Ediliyor"]])(
  "finishes a paused session as %s", async (role, code, label) => {
    moveTaskAction.mockResolvedValue({ ok: true });
    setWorkFocusAction.mockResolvedValue({ ok: true });
    board(role);
    const click = async name => act(async () => {
      fireEvent.click(within(card("Alpha")).getByRole("button", { name }));
    });
    await click("Bu işe başla");
    await click("Bu işi durdur");
    await click(/Bitti/);
    expect(moveTaskAction).toHaveBeenCalledWith(expect.objectContaining({ taskId: "Alpha", column: code, finishSession: true }));
    expect(column(label).contains(card("Alpha"))).toBe(true);
    expect(within(card("Alpha")).queryByText("Bitti")).toBeNull();
  },
);

it("requires a workspace before showing card creation", () => {
  const data = { tasks: [], spaces: [], people: [], viewerId: "me", viewerRole: "ADMIN" };
  const { rerender } = render(<WorkBoard data={data} />);
  expect(screen.queryByText("+ Kart ekle")).toBeNull();
  expect(screen.getByText("İlk çalışma alanını oluştur")).toBeTruthy();
  rerender(<WorkBoard data={{ ...data, spaces: [{ id: "s", name: "Flywork" }] }} />);
  expect(screen.getAllByText("+ Kart ekle")).toHaveLength(2);
});
