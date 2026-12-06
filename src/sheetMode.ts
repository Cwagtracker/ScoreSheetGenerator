import { newParticipant, type Project } from "./model";
export type SheetMode = "blank" | "details" | "participants";
export function projectForSheets(project: Project, mode: SheetMode): Project {
  if (mode === "participants") return { ...project, blankHeader: false };
  const empty = { ...newParticipant(), entryType: "" };
  if (mode === "details")
    return { ...project, blankHeader: false, participants: [empty] };
  return {
    ...project,
    blankHeader: true,
    trial: "",
    club: "",
    date: "",
    judge: "",
    round: "1",
    roundsPerSheet: project.roundsPerSheet,
    participants: [empty],
    plan: { ...project.plan, judgeName: "", trialRoundId: "1" },
  };
}
