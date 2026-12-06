import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { readSheet } from "read-excel-file/node";
import { groupParticipantRows, parseCsv } from "./importRows";
it("imports the sample class/judge/round blocks from both CSV and Excel", async () => {
  const csv = parseCsv(readFileSync("public/sample-trial-grouped.csv", "utf8")),
    excel = await readSheet("public/sample-trial-grouped.xlsx", 1);
  for (const rows of [csv, excel]) {
    const parsed = groupParticipantRows(rows, "Rally");
    expect(parsed.errors).toEqual([]);
    expect(parsed.rowCount).toBe(24);
    expect(
      parsed.groups.map((g) => [g.className, g.round, g.participants.length]),
    ).toEqual([
      ["Starter", "1", 4],
      ["ARF", "2", 4],
      ["Obedience 2", "1", 4],
      ["Obedience 3", "2", 4],
      ["Investigator 3", "1", 4],
      ["Detective 2", "2", 4],
    ]);
    expect(parsed.groups.every((g) => g.warnings.length === 0)).toBe(true);
  }
});
const headers = [
  "C-Wags reg number",
  "Handler",
  "Dog call name",
  "Reg or FEO",
  "Division",
  "Jump height",
];
it("uses source row numbers in grouped-file errors", () => {
  const parsed = groupParticipantRows(
    [
      ["Starter"],
      ["Judge"],
      ["Round 3"],
      headers,
      ["26-1234-01", "Alex", "", "Reg", "A", 8],
    ],
    "Rally",
  );
  expect(parsed.errors[0]).toContain("Row 5: missing Dog call name");
});
it("accepts the original grouped layout without a Round row", () => {
  const parsed = groupParticipantRows(
    [
      ["Starter"],
      ["Judge"],
      headers,
      ["26-1234-01", "Alex", "Maple", "Reg", "A", 8],
    ],
    "Rally",
    "4",
  );
  expect(parsed.errors).toEqual([]);
  expect(parsed.groups[0].round).toBe("4");
});
it("rejects missing judge, bad round and missing participant headings", () => {
  expect(() => groupParticipantRows([["Starter"], headers], "Rally")).toThrow(
    "judge",
  );
  expect(() =>
    groupParticipantRows(
      [["Starter"], ["Judge"], ["Round zero"], headers],
      "Rally",
    ),
  ).toThrow("Round 1");
  expect(() =>
    groupParticipantRows(
      [["Starter"], ["Judge"], ["Round 1"], ["Handler"]],
      "Rally",
    ),
  ).toThrow("missing columns");
});
