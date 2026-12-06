import { PDFDocument } from "pdf-lib";
import type { Project } from "./model";
import type { ImportGroup } from "./importRows";
import { importGroupPatch } from "./importRows";
import { defaultObediencePlan, validateObediencePlan } from "./rules";
import { makePdf } from "./exports";
import type { RallyCourseMapUpload } from "./rally";
import { publicAsset } from "./assets";
import type { OfficialObediencePdfTemplates } from "./reference/obediencePdf";

export function importedProjects(
  base: Project,
  groups: ImportGroup[],
): Project[] {
  return groups.map((group) => {
    const project = { ...base, ...importGroupPatch(base, group) };
    // Each spreadsheet block represents its stated round, never an invented second round.
    project.blankHeader = false;
    project.roundsPerSheet = 1;
    project.participants = project.participants.map((person) => ({
      ...person,
      rounds: [1],
    }));
    project.plan = defaultObediencePlan(
      project.level,
      project.round,
      project.judge,
    );
    return project;
  });
}
export function batchIssues(projects: Project[]): string[] {
  if (!projects.length) return ["Upload and add your classes first."];
  return projects.flatMap((project, i) => {
    if (project.discipline !== "Obedience") return [];
    const prefix = `Class ${i + 1}: ${project.className}, round ${project.round}`;
    const issues = validateObediencePlan({
      ...project.plan,
      judgeName: project.judge,
      trialRoundId: project.round,
    }).map((issue) => `${prefix}: ${issue.message}`);
    if (project.plan.status !== "finalized")
      issues.push(
        `${prefix}: review the course and select Finalize for Printing.`,
      );
    return issues;
  });
}
export async function makeBatchPdf(
  projects: Project[],
  assets?: {
    logo: Uint8Array;
    obedience: OfficialObediencePdfTemplates;
  },
  maps: Record<number, RallyCourseMapUpload> = {},
) {
  const issues = batchIssues(projects);
  if (issues.length) throw Error(issues.join("\n"));
  const load = async (name: string) => {
    const response = await fetch(publicAsset(name));
    if (!response.ok) throw Error(`Unable to load ${name}. Please try again.`);
    return new Uint8Array(await response.arrayBuffer());
  };
  const logo = assets?.logo || (await load("cwags-logo.png"));
  const templates: OfficialObediencePdfTemplates = { ...assets?.obedience };
  const combined = await PDFDocument.create();
  for (const [index, project] of projects.entries()) {
    if (project.discipline === "Obedience" && !templates[project.level])
      templates[project.level] = await load(
        `templates/obedience-pdf/level-${project.level}.pdf`,
      );
    const bytes = await makePdf(
      project,
      maps[index],
      undefined,
      logo,
      templates,
    );
    const document = await PDFDocument.load(bytes);
    for (const page of await combined.copyPages(
      document,
      document.getPageIndices(),
    ))
      combined.addPage(page);
  }
  combined.setTitle("C-Wags score sheets — all classes");
  return combined.save();
}
