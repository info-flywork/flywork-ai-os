import { expect, it } from "vitest";
import { resolveMealSelection } from "@/server/meals/selection";

const items = [
  { id: "dessert", slot: "DESSERT", available: true },
  { id: "side", slot: "MAIN", categoryName: "Yan Ürünler", available: true },
  { id: "rice", slot: "MAIN", categoryName: "Pilavlar", available: true },
  { id: "main", slot: "MAIN", categoryName: "Etli Yemekler", available: true },
  { id: "unavailable", slot: "DESSERT", available: false },
];
it.each([["dessert"], ["side"], ["rice"], ["dessert", "side", "rice"]])("allows an extra-only order starting with %s", (...ids) => {
  const result = resolveMealSelection(items, { extraItemIds: ids });
  expect(result.ok).toBe(true);
  expect(result.itemId).toBeNull();
  expect(result.extraItemIds).toEqual(ids);
});
it.each([[], ["unknown"], ["unavailable"], ["main"]])("rejects empty or invalid extras %j", (...ids) => {
  expect(resolveMealSelection(items, { extraItemIds: ids }).ok).toBe(false);
});
