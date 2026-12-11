import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { unzipSync, strFromU8 } from "fflate";
import { makePdf, makeScentWorkbook, scentPages } from "./pdf";
import { createDisciplineScoreSheetPdf } from "./reference/obediencePdf";
import { createRallyScoreSheetPdf } from "./rally";
import { createScentScoreSheetWorkbook } from "./reference/scentWorkbook";
import { initialProject } from "./model";
import { defaultObediencePlan, type ObedienceLevel } from "./rules";
import { addHeelingSection } from "./planner";
import { testTemplates } from "./testTemplates";
async function content(bytes: Uint8Array) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  });
  const doc = await task.promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const text = await page.getTextContent();
    pages.push(
      text.items
        .filter((i) => "str" in i)
        .map((i) =>
          "str" in i
            ? {
                text: i.str,
                x: i.transform[4],
                y: i.transform[5],
                width: i.width,
              }
            : {},
        ),
    );
  }
  await task.destroy();
  return pages;
}
const logo = new Uint8Array(readFileSync("public/cwags-logo.png"));
for (const level of [1, 2, 3, 4, 5] as ObedienceLevel[])
  it(`Obedience ${level} wrapper matches management exporter positions and wording`, async () => {
    const p = initialProject();
    p.level = level;
    p.className = `Obedience ${level}`;
    p.judge = "Sample Judge";
    p.trial = "Sample Trial";
    p.plan = defaultObediencePlan(level, "1", p.judge);
    p.plan.judgeOptions = {
      level3HeelingRequiredElement: "circle",
      level5FigureEightSegment: "1",
    };
    if ([1, 3, 5].includes(level)) p.plan = addHeelingSection(p.plan);
    p.plan.status = "finalized";
    const d = p.participants[0];
    d.handler = "Alex Carter";
    d.dog = "Maple";
    d.registration = "26-9001-01";
    d.division = "A";
    d.jumpHeight = "8";
    const round = {
      id: p.round,
      class_name: p.className,
      class_type: "obedience",
      judge_name: p.judge,
      round_number: 1,
    };
    const lines = [
      {
        selectionId: d.id,
        roundId: p.round,
        handler: d.handler,
        dog: d.dog,
        registration: d.registration,
        division: d.division,
        entryType: d.entryType,
        jumpHeight: d.jumpHeight,
        runningPosition: null,
      },
    ];
    const expected = await createDisciplineScoreSheetPdf(
      [round],
      lines,
      p.trial,
      p.date,
      testTemplates,
      logo,
      { "1": p.plan },
    );
    const actual = await makePdf(p, undefined, undefined, logo, testTemplates);
    expect(await content(actual)).toEqual(await content(expected));
    const pages = await content(actual);
    expect(pages).toHaveLength(1);
    const total = pages[0].find((item) => item.text?.startsWith("TOTAL:"))!;
    const general = pages[0].find(
      (item) => item.text === "GENERAL NON-QUALIFYING CONDITIONS",
    )!;
    const conditions = pages[0].filter(
      (item) =>
        item.x !== undefined &&
        item.x >= 188 &&
        item.y !== undefined &&
        item.y <= general.y! &&
        item.y > total.y!,
    );
    expect(conditions.length).toBeGreaterThan(0);
    for (const line of conditions)
      expect(line.y!).toBeGreaterThanOrEqual(total.y! + 24);
  }, 30000);
it("Scent workbook preserves the original worksheet XML and 50% Letter print setup", () => {
  const p = initialProject();
  p.discipline = "Scent";
  p.className = "Patrol 1";
  p.judge = "Sample Judge";
  p.participants[0].handler = "Alex";
  p.participants[0].dog = "Maple";
  const expected = unzipSync(
      createScentScoreSheetWorkbook(scentPages(p), p.date, logo),
    ),
    actual = unzipSync(makeScentWorkbook(p, logo));
  for (const key of Object.keys(expected).filter((k) =>
    k.startsWith("xl/worksheets/"),
  ))
    expect(strFromU8(actual[key])).toBe(strFromU8(expected[key]));
  const sheet = strFromU8(actual["xl/worksheets/sheet1.xml"]);
  expect(sheet).toContain('scale="50"');
  expect(sheet).toContain('paperSize="1"');
  expect(actual["xl/media/cwags-logo.png"]).toEqual(logo);
});
it("Rally wrapper uses the logo image and current exporter", async () => {
  const p = initialProject();
  p.discipline = "Rally";
  p.className = "Starter";
  const d = p.participants[0],
    template = new Uint8Array(readFileSync("public/cwags-logo.png"));
  const expected = await createRallyScoreSheetPdf(
    template,
    [
      {
        id: "1",
        class_name: "Starter",
        class_type: "rally",
        judge_name: "",
        round_number: 1,
      },
    ],
    [
      {
        selectionId: d.id,
        roundId: "1",
        handler: "",
        dog: "",
        registration: "",
        division: "",
        entryType: d.entryType,
        jumpHeight: "",
        runningPosition: null,
      },
    ],
    p.trial,
    p.date,
  );
  expect(await content(await makePdf(p, undefined, template))).toEqual(
    await content(expected),
  );
}, 30000);
