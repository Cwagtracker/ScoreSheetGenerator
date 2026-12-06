import { it, expect } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { groupParticipantRows, parseCsv } from "./importRows";
import { initialProject } from "./model";
import { importedProjects, batchIssues, makeBatchPdf } from "./batch";
import { testTemplates } from "./testTemplates";
const sample = () =>
  groupParticipantRows(
    parseCsv(readFileSync("public/sample-trial-grouped.csv", "utf8")),
    "Obedience",
    "1",
  );
const assets = {
  logo: new Uint8Array(readFileSync("public/cwags-logo.png")),
  rally: new Uint8Array(readFileSync("public/cwags-logo.png")),
  obedience: testTemplates,
};
it("imports all six groups with independent courses and exact stated scent rounds", () => {
  const projects = importedProjects(initialProject(), sample().groups);
  expect(projects).toHaveLength(6);
  expect(projects.reduce((n, p) => n + p.participants.length, 0)).toBe(24);
  expect(
    projects
      .filter((p) => p.discipline === "Scent")
      .every(
        (p) =>
          p.roundsPerSheet === 1 &&
          p.participants.every((d) => d.rounds.join() === "1"),
      ),
  ).toBe(true);
  const obedience = projects.filter((p) => p.discipline === "Obedience");
  expect(obedience[0].plan).not.toBe(obedience[1].plan);
  expect(
    batchIssues(projects).filter((issue) =>
      issue.includes("Finalize for Printing"),
    ),
  ).toHaveLength(2);
});
it("blocks incomplete courses instead of silently printing drafts in a batch", async () => {
  await expect(
    makeBatchPdf(importedProjects(initialProject(), sample().groups), assets),
  ).rejects.toThrow("Finalize for Printing");
  await expect(makeBatchPdf([], assets)).rejects.toThrow("Upload");
});
it("merges all classes and every entry into one ordered, final PDF", async () => {
  const projects = importedProjects(
    { ...initialProject(), trial: "Sample Trial", club: "Example Club" },
    sample().groups,
  );
  for (const p of projects)
    if (p.discipline === "Obedience") {
      p.plan.status = "finalized";
      p.plan.judgeOptions.level3HeelingRequiredElement = "circle";
    }
  const bytes = await makeBatchPdf(projects, assets);
  const doc = await PDFDocument.load(bytes);
  expect(doc.getPageCount()).toBe(18);
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  });
  const parsed = await task.promise;
  const pages: string[] = [];
  for (let i = 1; i <= parsed.numPages; i++) {
    const content = await (await parsed.getPage(i)).getTextContent();
    pages.push(
      content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
    );
  }
  const text = pages.join("\n");
  for (const p of projects)
    for (const person of p.participants)
      expect(text).toContain(person.registration);
  expect(pages[0]).toContain("Starter");
  expect(pages[4]).toContain("ARF");
  expect(text).toContain("Example Club");
  expect(text).not.toContain("Not for official use");
  await task.destroy();
  writeFileSync("work/pdfs/all-classes.pdf", bytes);
  writeFileSync(
    "work/batch-project.json",
    JSON.stringify({ ...projects[0], batch: projects }),
  );
}, 30000);
