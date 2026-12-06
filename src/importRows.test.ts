import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { readSheet } from "read-excel-file/node";
import {
  parseCsv,
  groupParticipantRows,
  importGroupPatch,
  TEMPLATE_HEADERS,
} from "./importRows";
import { initialProject } from "./model";
const team = [
  "Starter",
  "Judge Example",
  "00123-01",
  "Alex Morgan",
  "Willow",
  "Reg",
  "A",
  8,
];
describe("participant spreadsheet imports", () => {
  it("Excel template uses the same consistent headings as CSV", async () => {
    const rows = await readSheet("public/participant-template.xlsx", 1);
    expect(rows[0]).toEqual(TEMPLATE_HEADERS);
    expect(
      parseCsv(readFileSync("public/participant-template.csv", "utf8"))[0],
    ).toEqual(TEMPLATE_HEADERS);
  });
  it("groups classes and judges without mixing their participants", () => {
    const r = groupParticipantRows(
      [
        TEMPLATE_HEADERS,
        team,
        [...team.slice(0, 2), "00234-01", "Taylor", "Finn", "FEO", "B", 12],
        [
          "Advanced",
          "Another Judge",
          "00345-01",
          "Casey",
          "Pip",
          "Reg",
          "A",
          16,
        ],
      ],
      "Rally",
    );
    expect(r.errors).toEqual([]);
    expect(r.groups).toHaveLength(2);
    expect(r.groups[0].participants).toHaveLength(2);
    expect(r.groups[0].participants[0]).toMatchObject({
      registration: "00123-01",
      entryType: "Regular",
      division: "A",
      jumpHeight: "8",
      position: "1",
    });
    expect(r.groups[0].participants[1].entryType).toBe("FEO");
  });
  it("requires Rally Division, preserves it and includes Jump height", () => {
    expect(() =>
      groupParticipantRows(
        [TEMPLATE_HEADERS.filter((h) => h !== "Division"), team],
        "Rally",
      ),
    ).toThrow("Division");
    const r = groupParticipantRows(
      [TEMPLATE_HEADERS, [...team.slice(0, 6), "", 8]],
      "Rally",
    );
    expect(r.errors[0]).toContain("Division");
  });
  it("reports a missing jump column and warns for blank heights", () => {
    expect(() =>
      groupParticipantRows([TEMPLATE_HEADERS.slice(0, -1), team], "Obedience"),
    ).toThrow("Jump height");
    expect(
      groupParticipantRows(
        [TEMPLATE_HEADERS, [...team.slice(0, -1), ""]],
        "Rally",
      ).groups[0].warnings[0],
    ).toContain("Jump height is blank");
  });
  it("accepts numeric inches and strips inch suffixes", () => {
    const r = groupParticipantRows(
      [TEMPLATE_HEADERS, [...team.slice(0, -1), '12"']],
      "Rally",
    );
    expect(r.groups[0].participants[0].jumpHeight).toBe("12");
    expect(
      groupParticipantRows(
        [TEMPLATE_HEADERS, [...team.slice(0, -1), "twelve"]],
        "Rally",
      ).errors[0],
    ).toContain("Jump height");
  });
  it("Scent needs neither division nor jump columns", () => {
    const r = groupParticipantRows(
      [TEMPLATE_HEADERS.slice(0, 6), ["Patrol 1", ...team.slice(1, 6)]],
      "Scent",
    );
    expect(r.errors).toEqual([]);
    expect(r.groups[0].participants[0].rounds).toEqual([1, 2]);
  });
  it("optional round, running position and Scent rounds are preserved", () => {
    const rows = [
      [...TEMPLATE_HEADERS, "Round", "Running position", "Scent rounds"],
      ["Patrol 1", ...team.slice(1), 3, 9, "2"],
    ];
    const r = groupParticipantRows(rows, "Scent");
    expect(r.groups[0].round).toBe("3");
    expect(r.groups[0].participants[0]).toMatchObject({
      position: "9",
      rounds: [2],
    });
  });
  it("blocks invalid entries and duplicates with source row numbers", () => {
    const r = groupParticipantRows(
      [TEMPLATE_HEADERS, team, team, [...team.slice(0, 5), "maybe", "A", 8]],
      "Rally",
    );
    expect(r.errors[0]).toContain("Row 3: duplicate");
    expect(r.errors[1]).toContain("Row 4: Reg or FEO");
  });
  it("accepts headers in any order and ignores extra columns", () => {
    const headers = [...TEMPLATE_HEADERS].reverse(),
      values = [...team].reverse();
    const r = groupParticipantRows(
      [
        [...headers, "Notes"],
        [...values, "Club note"],
      ],
      "Rally",
    );
    expect(r.groups[0].participants[0].dog).toBe("Willow");
  });
  it("CSV handles BOM, CRLF, commas, newlines and escaped quotes", () => {
    const csv =
      '\uFEFFClass,Judge\r\n"Starter, A","Judge ""Example""\nName"\r\n';
    expect(parseCsv(csv)).toEqual([
      ["Class", "Judge"],
      ["Starter, A", 'Judge "Example"\nName'],
    ]);
    expect(() => parseCsv('"unfinished')).toThrow("unfinished");
  });
  it("loads chosen group while preserving event data and selecting obedience level", () => {
    const p = initialProject();
    p.trial = "Autumn Trial";
    const group = groupParticipantRows(
      [TEMPLATE_HEADERS, ["Level 3", ...team.slice(1)]],
      "Obedience",
    ).groups[0];
    const patch = importGroupPatch(p, group);
    expect(patch.level).toBe(3);
    expect(patch.plan?.level).toBe(3);
    expect(patch).not.toHaveProperty("trial");
    expect(p.trial).toBe("Autumn Trial");
    expect(
      importGroupPatch(
        p,
        groupParticipantRows([TEMPLATE_HEADERS, team], "Obedience").groups[0],
      ).discipline,
    ).toBe("Rally");
  });
  it("rejects empty sheets, duplicate headings and excessive rows", () => {
    expect(() => groupParticipantRows([TEMPLATE_HEADERS], "Rally")).toThrow(
      "No participant",
    );
    expect(() =>
      groupParticipantRows([[...TEMPLATE_HEADERS, "Handler"], team], "Rally"),
    ).toThrow("more than once");
    expect(() =>
      groupParticipantRows(
        [TEMPLATE_HEADERS, ...Array(501).fill(team)],
        "Rally",
      ),
    ).toThrow("500");
  });
});
