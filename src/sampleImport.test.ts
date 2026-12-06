import { it, expect } from "vitest";
import { readSheet } from "read-excel-file/node";
import { groupParticipantRows, importGroupPatch } from "./importRows";
import { initialProject } from "./model";
it("downloadable example imports all six class groups with 24 fictional entries", async () => {
  const rows = await readSheet("public/sample-trial-import.xlsx", 1);
  const imported = groupParticipantRows(rows, "Obedience");
  expect(imported.errors).toEqual([]);
  expect(imported.rowCount).toBe(24);
  expect(imported.groups).toHaveLength(6);
  expect(imported.groups.map((g) => g.className)).toEqual([
    "Patrol 1",
    "Detective 2",
    "Obedience 2",
    "Obedience 3",
    "Starter",
    "Advanced",
  ]);
  for (const discipline of ["Scent", "Obedience", "Rally"])
    expect(
      imported.groups.filter((g) => g.discipline === discipline),
    ).toHaveLength(2);
  for (const group of imported.groups) {
    expect(group.participants).toHaveLength(4);
    expect(group.warnings).toEqual([]);
    expect(importGroupPatch(initialProject(), group).participants).toHaveLength(
      4,
    );
  }
  expect(imported.groups[0].participants.map((p) => p.rounds)).toEqual([
    [1, 2],
    [1],
    [2],
    [1, 2],
  ]);
  expect(imported.groups[4].participants.map((p) => p.division)).toEqual([
    "A",
    "B",
    "A",
    "JR",
  ]);
  expect(imported.groups[5].participants.map((p) => p.division)).toContain(
    "TO",
  );
  expect(imported.groups[4].participants[0].jumpHeight).toBe("8");
});
