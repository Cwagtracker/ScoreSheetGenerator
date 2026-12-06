import { it, expect } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import XLSX from "xlsx-js-style";
import { initialProject } from "./model";
import { projectForSheets } from "./sheetMode";
import { makePdf, makeScentWorkbook } from "./pdf";
import { testTemplates } from "./testTemplates";
it("blank mode removes stored event and competitor data while preserving course choices", () => {
  const source = initialProject();
  source.trial = "Hidden trial";
  source.judge = "Hidden judge";
  source.participants[0].handler = "Hidden handler";
  const blank = projectForSheets(source, "blank");
  expect(blank.blankHeader).toBe(true);
  expect(blank.date).toBe("");
  expect(blank.judge).toBe("");
  expect(blank.participants[0].handler).toBe("");
  expect(blank.plan.items).toEqual(source.plan.items);
  const details = projectForSheets(source, "details");
  expect(details.trial).toBe(source.trial);
  expect(details.participants[0].handler).toBe("");
  expect(projectForSheets(source, "participants").participants).toEqual(
    source.participants,
  );
});
for (const discipline of ["Scent", "Rally", "Obedience"] as const)
  it(`prints a blank ${discipline} header with no default date, judge or round`, async () => {
    const source = initialProject();
    source.discipline = discipline;
    source.roundsPerSheet = 1;
    source.className =
      discipline === "Obedience"
        ? "Obedience 1"
        : discipline === "Scent"
          ? "Patrol 1"
          : "Starter";
    source.trial = "Hidden trial";
    source.club = "Hidden host";
    source.judge = "Hidden judge";
    source.date = "2026-12-25";
    source.plan.status = "finalized";
    const bytes = await makePdf(
      projectForSheets(source, "blank"),
      undefined,
      new Uint8Array(readFileSync("public/cwags-logo.png")),
      new Uint8Array(readFileSync("public/cwags-logo.png")),
      testTemplates,
    );
    const task = getDocument({
      data: new Uint8Array(bytes),
      useSystemFonts: true,
    });
    const doc = await task.promise;
    const content = await (await doc.getPage(1)).getTextContent();
    const text = content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
    for (const forbidden of [
      "Hidden trial",
      "Hidden host",
      "Hidden judge",
      "2026-12-25",
      "Round 1",
      "REGULAR",
    ])
      expect(text).not.toContain(forbidden);
    if (discipline !== "Obedience")
      expect(text).not.toContain(source.className);
    await task.destroy();
    writeFileSync(`work/pdfs/blank-mode-${discipline}.pdf`, bytes);
  }, 30000);
it("single-round scent rows alternate shading and retain P/F on every blank row", () => {
  const p = projectForSheets(
    { ...initialProject(), discipline: "Scent", roundsPerSheet: 1 },
    "blank",
  );
  const workbook = XLSX.read(makeScentWorkbook(p), {
    type: "array",
    cellStyles: true,
  });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  expect(sheet.A10.s.fgColor?.rgb || sheet.A10.s.fill?.fgColor?.rgb).not.toBe(
    sheet.A11.s.fgColor?.rgb || sheet.A11.s.fill?.fgColor?.rgb,
  );
  for (let r = 10; r <= 29; r++) {
    expect(sheet[`S${r}`].v).toBe("P");
    expect(sheet[`T${r}`].v).toBe("F");
  }
});
it("keeps both one-round and paired-round layouts when printing blank Scent sheets", () => {
  for (const count of [1, 2] as const) {
    const project = projectForSheets(
      { ...initialProject(), discipline: "Scent", roundsPerSheet: count },
      "blank",
    );
    expect(project.roundsPerSheet).toBe(count);
    const book = XLSX.read(makeScentWorkbook(project), { type: "array" });
    const sheet = book.Sheets[book.SheetNames[0]];
    expect(sheet.A6.v).toBe(count === 1 ? "Scent 1" : "Round 1 — Scent 1");
  }
});
it("shows the official blank template while an Obedience course still needs choices", async () => {
  const source = initialProject();
  source.level = 3;
  source.className = "Obedience 3";
  const { defaultObediencePlan } = await import("./rules");
  source.plan = defaultObediencePlan(3, "1", "");
  const bytes = await makePdf(
    projectForSheets(source, "blank"),
    undefined,
    undefined,
    undefined,
    testTemplates,
    true,
  );
  expect(bytes.length).toBeGreaterThan(1000);
  await expect(
    makePdf(
      projectForSheets(source, "blank"),
      undefined,
      undefined,
      undefined,
      testTemplates,
    ),
  ).rejects.toThrow("required Level 3");
});
it("previews the modern Level 3 and 5 layouts while Heeling choices are pending, but blocks print export", async () => {
  const { defaultObediencePlan } = await import("./rules");
  for (const level of [3, 5] as const) {
    const p = initialProject();
    p.level = level;
    p.className = `Obedience ${level}`;
    p.plan = defaultObediencePlan(level, "1", "");
    const bytes = await makePdf(
      projectForSheets(p, "blank"),
      undefined,
      undefined,
      undefined,
      testTemplates,
      true,
    );
    const task = getDocument({
      data: new Uint8Array(bytes),
      useSystemFonts: true,
    });
    const doc = await task.promise;
    const content = await (await doc.getPage(1)).getTextContent();
    const text = content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
    expect(text).toContain("Official deduction guide");
    expect(text).not.toContain("DRAFT PREVIEW");
    await task.destroy();
    await expect(
      makePdf(
        projectForSheets(p, "blank"),
        undefined,
        undefined,
        undefined,
        testTemplates,
      ),
    ).rejects.toThrow();
  }
});
