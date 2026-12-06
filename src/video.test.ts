import { it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  newVideoCourse,
  moveVideoBlock,
  videoRequirements,
  VIDEO_EXERCISES,
  parseVideoCourses,
  type VideoCourse,
} from "./video";
import { makeVideoPdf } from "./videoPdf";
import { newParticipant } from "./model";
import VideoWorkspace from "./VideoWorkspace";
function complete(c: VideoCourse): VideoCourse {
  return {
    ...c,
    walkPosition: "Sit",
    stayPosition: "Down",
    leashPosition: "Sit",
    frontPosition: "Stand",
    heelingElement: "Figure 8",
    heelingInstructions:
      "Forward 40 ft, right turn, normal pace, slow, normal, fast, normal, left turn, about turn; Figure 8; total 140 ft; halt with dog sitting.",
    finalized: true,
  };
}
it("requires the judge choices and at least one valid L3 Heeling element", () => {
  for (const level of [1, 2, 3] as const) {
    const c = newVideoCourse(level);
    expect(videoRequirements(c).some((r) => !r.complete)).toBe(true);
    expect(videoRequirements(complete(c)).every((r) => r.complete)).toBe(true);
    expect(
      VIDEO_EXERCISES[level].reduce((s, e) => s + (e.points || 0), 0),
    ).toBe(100);
  }
  const c = complete(newVideoCourse(3));
  c.heelingElement = "";
  expect(videoRequirements(c).find((r) => r.id === "element")?.complete).toBe(
    false,
  );
});
it("keeps Level 2 opening, linked pair, and ending fixed through movement", () => {
  let c = newVideoCourse(2);
  expect(moveVideoBlock(c, "heel", 1)).toBe(c);
  expect(moveVideoBlock(c, "figure8", 1)).toBe(c);
  expect(moveVideoBlock(c, "stay", -1)).toBe(c);
  expect(moveVideoBlock(c, "position", 1)).toBe(c);
  c = moveVideoBlock(c, "call", 1);
  expect(c.order).toEqual([
    "heel",
    "figure8",
    "jump",
    "call",
    "position",
    "exam",
    "stay",
    "leash",
  ]);
  expect(videoRequirements(complete(c)).every((r) => r.complete)).toBe(true);
});
it("allows Level 2 Stay without a judge position selection", async () => {
  const c = { ...complete(newVideoCourse(2)), stayPosition: "" };
  expect(videoRequirements(c).every((r) => r.complete)).toBe(true);
  const task = getDocument({
    data: new Uint8Array(await makeVideoPdf([c], "blank")),
    useSystemFonts: true,
  });
  const doc = await task.promise;
  const content = await (await doc.getPage(1)).getTextContent();
  const text = content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
  expect(text).toContain("Stand, Sit or Down (handler's choice)");
  expect(text).not.toContain("Stay: not selected");
  await task.destroy();
});
it("moves combined Level 3 Heeling and rejects a combination with no following exercise", () => {
  let c = complete(newVideoCourse(3));
  c.combine = ["heel"];
  c = moveVideoBlock(c, "heel", 1);
  expect(c.order.slice(1, 3)).toEqual(["heel", "drop"]);
  c.order = [...c.order.filter((id) => id !== "heel"), "heel"];
  expect(videoRequirements(c).find((r) => r.id === "combine")?.complete).toBe(
    false,
  );
});
it("rejects malformed saved Video projects", () => {
  const c = newVideoCourse();
  c.order.push("invalid");
  expect(() => parseVideoCourses(JSON.stringify([c]))).toThrow();
});
it("shows the video entry, levels, pending checklist and print gating", () => {
  const html = renderToStaticMarkup(createElement(VideoWorkspace));
  expect(html).toContain("Video Obedience score sheets");
  expect(html).toContain("Coming later");
  expect(html).toContain("Course requirements");
  expect(html).toContain('disabled="">Download selected class PDF');
});
it("produces modern one-page sheets for each level, supports blank previews and gates unfinished export", async () => {
  mkdirSync("work/pdfs", { recursive: true });
  const logo = new Uint8Array(readFileSync("public/cwags-logo.png"));
  const courses = ([1, 2, 3] as const).map((level) =>
    complete(newVideoCourse(level)),
  );
  for (const c of courses) {
    await expect(
      makeVideoPdf([newVideoCourse(c.level)], "blank"),
    ).rejects.toThrow();
    const pending = await makeVideoPdf(
      [newVideoCourse(c.level)],
      "blank",
      true,
      logo,
    );
    expect((await PDFDocument.load(pending)).getPageCount()).toBe(1);
    const bytes = await makeVideoPdf([c], "blank", false, logo);
    writeFileSync(`work/pdfs/video-live-level-${c.level}.pdf`, bytes);
    const task = getDocument({
        data: new Uint8Array(bytes),
        useSystemFonts: true,
      }),
      doc = await task.promise;
    expect(doc.numPages).toBe(1);
    const content = await (await doc.getPage(1)).getTextContent();
    const text = content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
    for (const word of [
      "VIDEO LEVEL",
      "FINAL SCORE",
      "UNDETERMINED",
      "Time:",
      "Short / missing pauses:",
    ])
      expect(text).toContain(word);
    expect(text).not.toContain("Regular");
    expect(text).not.toContain("Round 1");
    await task.destroy();
  }
  courses[2].order.push("heel2");
  courses[2].project.participants = [
    {
      ...newParticipant(),
      handler: "Alex Carter",
      dog: "Maple",
      registration: "26-9001-01",
    },
    {
      ...newParticipant(),
      handler: "Sam Rivera",
      dog: "Pippin",
      registration: "26-9002-01",
    },
  ];
  const batch = await makeVideoPdf(courses, "participants", false, logo);
  expect((await PDFDocument.load(batch)).getPageCount()).toBe(4);
  writeFileSync("work/pdfs/video-live-batch.pdf", batch);
}, 30000);
