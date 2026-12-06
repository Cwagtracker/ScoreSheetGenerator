import { it, expect } from "vitest";
import { CLASS_NAMES, resolveClass } from "./classes";
import {
  groupParticipantRows,
  TEMPLATE_HEADERS,
  importGroupPatch,
} from "./importRows";
import { initialProject } from "./model";
it("catalogue retains all reference classes in order and excludes Games", () => {
  expect(CLASS_NAMES.Rally).toEqual([
    "Starter",
    "Advanced",
    "Pro",
    "ARF",
    "Zoom 1",
    "Zoom 1.5",
    "Zoom 2",
  ]);
  expect(CLASS_NAMES.Scent).toHaveLength(15);
  expect(CLASS_NAMES.Scent).toContain("Dasher 6");
  expect(resolveClass("Games 1")).toBeUndefined();
});
it("normalizes legacy class names without confusing Zoom 1 and Zoom 1.5", () => {
  expect(resolveClass("patrol")?.name).toBe("Patrol 1");
  expect(resolveClass("Obedience Level 5")?.name).toBe("Obedience 5");
  expect(resolveClass("Level 2")?.name).toBe("Obedience 2");
  expect(resolveClass("Zoom 1.5")?.name).toBe("Zoom 1.5");
  expect(resolveClass("Private Inv")?.name).toBe("Private Investigator");
});
it("mixed spreadsheets preserve discipline, names and divisions for each group", () => {
  const rows = [
    TEMPLATE_HEADERS,
    ["Patrol", "Judge S", "1", "Sam", "Finn", "Reg", "", ""],
    ["Zoom 1.5", "Judge R", "2", "Alex", "Willow", "FEO", "Division B", 8],
    ["Obedience 4", "Judge O", "3", "Casey", "Pip", "Reg", "A", 12],
  ];
  const r = groupParticipantRows(rows, "Scent");
  expect(r.errors).toEqual([]);
  expect(r.groups.map((g) => g.className)).toEqual([
    "Patrol 1",
    "Zoom 1.5",
    "Obedience 4",
  ]);
  expect(r.groups.map((g) => g.discipline)).toEqual([
    "Scent",
    "Rally",
    "Obedience",
  ]);
  expect(r.groups[1].participants[0].division).toBe("B");
  expect(importGroupPatch(initialProject(), r.groups[2])).toMatchObject({
    discipline: "Obedience",
    level: 4,
  });
});
it("rejects misspelled classes and unsupported divisions", () => {
  expect(
    groupParticipantRows(
      [TEMPLATE_HEADERS, ["Startter", "J", "1", "A", "D", "Reg", "A", 8]],
      "Rally",
    ).errors[0],
  ).toContain("Unknown C-Wags class");
  expect(
    groupParticipantRows(
      [TEMPLATE_HEADERS, ["Starter", "J", "1", "A", "D", "Reg", "X", 8]],
      "Rally",
    ).errors[0],
  ).toContain("Division must be");
});
