import type { CourseRequirement } from "./courseRequirements";
import { initialProject, type Project } from "./model";
export const VIDEO_RULES = [
  "https://c-wags.org/wp-content/uploads/2020/11/VideoObedienceL1-L2-7-1-2020v6.pdf",
  "https://c-wags.org/wp-content/uploads/2023/11/Video_Ob_Level_3-4-5_2023.pdf",
];
export type VideoLevel = 1 | 2 | 3;
export type VideoExercise = {
  id: string;
  name: string;
  points: number | null;
  procedure: string;
  pauses: number;
  deductions: string;
};
const ex = (
  id: string,
  name: string,
  points: number | null,
  procedure: string,
  pauses: number,
  deductions: string,
): VideoExercise => ({ id, name, points, procedure, pauses, deductions });
export const VIDEO_EXERCISES: Record<VideoLevel, VideoExercise[]> = {
  1: [
    ex(
      "heel",
      "On-Leash Heeling",
      40,
      "4-6 ft leash.",
      0,
      "Major: wrong turn 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "walk",
      "Walk Around",
      10,
      "Heel 8 ft; Sit or Down; walk around dog.",
      2,
      "NQ: position change or turn 90 degrees or more. Minor: extra cue 3.",
    ),
    ex(
      "position",
      "Position Change",
      10,
      "Begin sitting; Sit-Down-Sit.",
      3,
      "NQ: anticipation. Minor: extra cue 3.",
    ),
    ex(
      "front",
      "Find Front Forward",
      20,
      "Begin sitting; leave 4 ft; front, then heel 8 ft.",
      2,
      "Major: failure to front 5. Minor: extra cue, no sit or sitting on forward 3.",
    ),
    ex(
      "call",
      "Call to Heel",
      10,
      "Begin sitting; handler leaves 4 ft.",
      3,
      "NQ: anticipation. Major: failure to heel 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "stay",
      "Stay",
      10,
      "Heel 8 ft; Sit or Down; distraction; hold at least 8 seconds; return to heel.",
      0,
      "NQ: position change or Stay under 8 seconds.",
    ),
  ],
  2: [
    ex(
      "heel",
      "Heeling",
      25,
      "Opening block; leash optional, same for Figure 8.",
      0,
      "Major: wrong turn 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "figure8",
      "Figure 8",
      15,
      "Continues from Heeling; tie-breaker.",
      0,
      "Minor: extra cue or no sit 3.",
    ),
    ex(
      "call",
      "Call to Heel",
      10,
      "Handler leaves 8 ft; followed by Position Change.",
      1,
      "Major: failure to heel 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "position",
      "Position Change",
      10,
      "Handler 4 ft away; Stand-Down-Sit-return.",
      2,
      "NQ: turn 90 degrees or more. Minor: extra cue 3.",
    ),
    ex(
      "jump",
      "Recall Over Jump",
      15,
      "At least 8 ft; front and finish.",
      2,
      "NQ: fails first come cue or jump. Major: failure to front 5. Minor: extra cue, no sit or no finish 3.",
    ),
    ex(
      "exam",
      "Stand for Handler Exam",
      15,
      "Heel 8 ft; stand; leave 8 ft; two-hand pet, paw and teeth exam.",
      1,
      "NQ: position change or moves away. Major: sits on stand cue. Minor: extra cue 3.",
    ),
    ex(
      "stay",
      "Stay",
      null,
      "Penultimate; replaces Honor. Stand, Sit or Down (handler's choice). Distraction behind dog; leave 12 ft; 15 seconds; return around dog.",
      0,
      "NQ: position change, turn 90 degrees or more, or under 15 seconds.",
    ),
    ex(
      "leash",
      "Leave Dog for Leash",
      10,
      "Last exercise; heel 8 ft; Sit or Down; leave dog.",
      1,
      "NQ: position change or turn 90 degrees or more.",
    ),
  ],
  3: [
    ex(
      "heel",
      "Off-Leash Heeling",
      25,
      "120-160 ft total; right, left, about turn, slow, fast, halt; finish with a halt-sit.",
      0,
      "Major: wrong turn 5. Minor: extra cue or no sit 3; extra hand/arm cue 3.",
    ),
    ex(
      "drop",
      "Drop on Recall",
      10,
      "Leave dog; come-drop-come; front sit; no finish.",
      1,
      "NQ: fails first come/drop/come cue or anticipates drop. Major: failure to front 5. Minor: extra front cue or no sit 3.",
    ),
    ex(
      "front",
      "Find Front",
      10,
      "Heel 8 ft; Sit or Stand; leave 6 ft; turn 90 degrees to camera; front, no finish.",
      0,
      "NQ: fails first come cue, no front, or 90 degrees out of position. Minor: extra front cue or no sit 3.",
    ),
    ex(
      "signals",
      "Signals",
      10,
      "Handler 8 ft away; Down-Sit-Come; no finish. Voice and hand cues allowed.",
      4,
      "NQ: fails first down/sit/come cue. Major: failure to front 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "jump",
      "Directed Jump",
      15,
      "At least 15 ft beyond jump and 6 ft to side; front and finish.",
      2,
      "NQ: jump not taken. Major: failure to front 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "retrieve",
      "Retrieve Over Broad Jump",
      15,
      "Retrieve, front and finish.",
      1,
      "NQ: fails jump, retrieve or delivery within reach. Major: failure to front 5. Minor: extra cue or no sit 3.",
    ),
    ex(
      "goout",
      "Go Out - Sit",
      15,
      "Send 20 ft to 5 x 5 ft target; sit; return to heel.",
      2,
      "NQ: more than 2 ft outside target. Major: outside target within 2 ft. Minor: extra cue or no sit 3.",
    ),
  ],
};
export type VideoCourse = {
  version: 1;
  kind: "video-obedience";
  level: VideoLevel;
  project: Project;
  order: string[];
  walkPosition: string;
  stayPosition: string;
  leashPosition: string;
  frontPosition: string;
  heelingElement: string;
  heelingInstructions: string;
  combine: string[];
  finalized: boolean;
};
export function newVideoCourse(
  level: VideoLevel = 1,
  project = initialProject(),
): VideoCourse {
  return {
    version: 1,
    kind: "video-obedience",
    level,
    project: {
      ...project,
      discipline: "Obedience",
      level,
      className: `Obedience ${level}`,
    },
    order: VIDEO_EXERCISES[level].map((e) => e.id),
    walkPosition: "",
    stayPosition: "",
    leashPosition: "",
    frontPosition: "",
    heelingElement: "",
    heelingInstructions: "",
    combine: [],
    finalized: false,
  };
}
export const videoExercise = (course: VideoCourse, id: string) =>
  VIDEO_EXERCISES[course.level].find(
    (e) => e.id === (id === "heel2" ? "heel" : id),
  )!;
export function videoBlocks(course: VideoCourse): string[][] {
  const blocks: string[][] = [];
  for (const id of course.order) {
    const prior = blocks.at(-1);
    if (
      prior &&
      ((course.level === 2 &&
        ((id === "figure8" && prior.at(-1) === "heel") ||
          (id === "position" && prior.at(-1) === "call") ||
          (id === "leash" && prior.at(-1) === "stay"))) ||
        (course.level === 3 && course.combine.includes(prior.at(-1)!)))
    )
      prior.push(id);
    else blocks.push([id]);
  }
  return blocks;
}
export function moveVideoBlock(
  course: VideoCourse,
  id: string,
  direction: -1 | 1,
): VideoCourse {
  const blocks = videoBlocks(course),
    index = blocks.findIndex((b) => b[0] === id),
    target = index + direction;
  if (index < 0 || target < 0 || target >= blocks.length) return course;
  if (
    course.level === 2 &&
    (index === 0 ||
      target === 0 ||
      index === blocks.length - 1 ||
      target === blocks.length - 1)
  )
    return course;
  [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
  return { ...course, order: blocks.flat(), finalized: false };
}
export function videoRequirements(c: VideoCourse): CourseRequirement[] {
  const req = (
    id: string,
    label: string,
    complete: boolean,
  ): CourseRequirement => ({
    id,
    label,
    complete,
    details: complete ? [] : [label],
  });
  const catalog = VIDEO_EXERCISES[c.level];
  const validOrder =
    c.order.length === new Set(c.order).size &&
    catalog.every((e) => c.order.includes(e.id)) &&
    c.order.every(
      (id) =>
        catalog.some((e) => e.id === id) || (c.level === 3 && id === "heel2"),
    );
  const result = [
    req(
      "exercises",
      "All required exercises; 100 points scored once",
      validOrder && catalog.reduce((s, e) => s + (e.points || 0), 0) === 100,
    ),
    req(
      "pattern",
      "Enter the judge’s Heeling pattern instructions",
      Boolean(c.heelingInstructions.trim()),
    ),
  ];
  if (c.level === 1)
    result.push(
      req(
        "walk",
        "Choose Sit or Down for Walk Around",
        ["Sit", "Down"].includes(c.walkPosition),
      ),
      req(
        "stay",
        "Choose Sit or Down for Stay",
        ["Sit", "Down"].includes(c.stayPosition),
      ),
    );
  if (c.level === 2)
    result.push(
      req(
        "opening",
        "Heeling and Figure 8 stay first",
        c.order[0] === "heel" && c.order[1] === "figure8",
      ),
      req(
        "linked",
        "Call to Heel and Position Change stay together",
        c.order.indexOf("position") === c.order.indexOf("call") + 1,
      ),
      req(
        "ending",
        "Stay then Leave Dog for Leash stay last",
        c.order.at(-2) === "stay" && c.order.at(-1) === "leash",
      ),
      req(
        "leash",
        "Choose Sit or Down for Leave Dog for Leash",
        ["Sit", "Down"].includes(c.leashPosition),
      ),
    );
  if (c.level === 3)
    result.push(
      req(
        "front",
        "Choose Sit or Stand for Find Front",
        ["Sit", "Stand"].includes(c.frontPosition),
      ),
      req(
        "element",
        "Include a circle, Figure 8 or 270-degree turn",
        ["Circle", "Figure 8", "270-degree turn"].includes(c.heelingElement),
      ),
      req(
        "combine",
        "Each combined Heeling section has one following exercise",
        new Set(c.combine).size === c.combine.length &&
          c.combine.every(
            (id) =>
              ["heel", "heel2"].includes(id) &&
              c.order.includes(id) &&
              Boolean(c.order[c.order.indexOf(id) + 1]) &&
              !["heel", "heel2"].includes(c.order[c.order.indexOf(id) + 1]),
          ),
      ),
    );
  return result;
}
export function parseVideoCourses(text: string): VideoCourse[] {
  const data = JSON.parse(text);
  if (!Array.isArray(data) || !data.length || data.length > 500)
    throw Error("Choose a saved Video Obedience project.");
  for (const c of data) {
    if (
      c?.version !== 1 ||
      c.kind !== "video-obedience" ||
      ![1, 2, 3].includes(c.level) ||
      !Array.isArray(c.order) ||
      !Array.isArray(c.combine) ||
      c.order.some((id: unknown) => typeof id !== "string") ||
      c.combine.some((id: unknown) => typeof id !== "string")
    )
      throw Error("Invalid Video Obedience course.");
    for (const key of [
      "walkPosition",
      "stayPosition",
      "leashPosition",
      "frontPosition",
      "heelingElement",
      "heelingInstructions",
    ])
      if (typeof c[key] !== "string" || c[key].length > 5000)
        throw Error("Invalid course option.");
    if (!videoRequirements(c)[0].complete)
      throw Error(
        "The saved course has missing, duplicate or unknown exercises.",
      );
  }
  return data;
}
