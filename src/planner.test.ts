import { describe, it, expect } from "vitest";
import {
  defaultObediencePlan,
  validateObediencePlan,
  type ObedienceLevel,
  type ObedienceClassPlan,
} from "./rules";
import {
  addHeelingSection,
  canAddHeelingSection,
  canDropCourseBlock,
  canMoveCourseBlock,
  courseBlocks,
  dropCourseBlock,
  moveCourseBlock,
  normalizeCoursePlan,
  removeHeelingSection,
} from "./planner";
import { initialProject, parseProject } from "./model";
const configured = (level: ObedienceLevel): ObedienceClassPlan => ({
  ...defaultObediencePlan(level, "1", "Judge"),
  judgeOptions: {
    level3HeelingRequiredElement: "circle",
    level5FigureEightSegment: "1",
  },
});
const ids = (p: ReturnType<typeof configured>) =>
  p.items.map((i) => i.exerciseId);
describe("rule-locked planner", () => {
  for (const level of [1, 2, 3, 4, 5] as ObedienceLevel[])
    it(`every arrow and drop in Level ${level} preserves required order`, () => {
      const p = configured(level),
        snapshot = JSON.stringify(p);
      for (let from = 0; from < p.items.length; from++) {
        for (const direction of [-1, 1] as const) {
          const moved = moveCourseBlock(p, from, direction);
          expect(validateObediencePlan(moved)).toEqual([]);
          expect(moved.items.map((i) => i.performanceOrder)).toEqual(
            moved.items.map((_, n) => n + 1),
          );
        }
        for (let to = 0; to < p.items.length; to++) {
          const moved = dropCourseBlock(p, from, to);
          expect(validateObediencePlan(moved)).toEqual([]);
          expect(moved.items).toHaveLength(p.items.length);
        }
      }
      expect(JSON.stringify(p)).toBe(snapshot);
    });
  it("Level 1 Greeting cannot move or be crossed, and a split is inserted before it", () => {
    const p = configured(1),
      last = p.items.length - 1;
    expect(canMoveCourseBlock(p, last, -1)).toBe(false);
    expect(canMoveCourseBlock(p, last - 1, 1)).toBe(false);
    expect(canDropCourseBlock(p, 0, last)).toBe(false);
    expect(canDropCourseBlock(p, last, 0)).toBe(false);
    const split = addHeelingSection(p);
    expect(split.items.at(-1)?.exerciseId).toBe("l1-greeting");
    expect(validateObediencePlan(split)).toEqual([]);
    expect(canAddHeelingSection(split)).toBe(false);
    expect(addHeelingSection(split)).toBe(split);
  });
  it("Level 2 first block and both ending exercises stay pinned", () => {
    const p = configured(2);
    for (const index of [0, 1, 6, 7]) {
      expect(
        courseBlocks(p).find((b) => b.indices.includes(index))?.locked,
      ).toBe(true);
      expect(canMoveCourseBlock(p, index, -1)).toBe(false);
      expect(canMoveCourseBlock(p, index, 1)).toBe(false);
    }
    expect(canMoveCourseBlock(p, 2, -1)).toBe(false);
    expect(canMoveCourseBlock(p, 5, 1)).toBe(false);
  });
  it("moving either Call to Heel or Position Change moves their whole pair with arrows and drops", () => {
    const p = configured(2);
    for (const index of [3, 4]) {
      const up = moveCourseBlock(p, index, -1);
      expect(ids(up).slice(2, 4)).toEqual([
        "l2-call-to-heel",
        "l2-position-change",
      ]);
      const down = moveCourseBlock(p, index, 1);
      expect(ids(down).slice(4, 6)).toEqual([
        "l2-call-to-heel",
        "l2-position-change",
      ]);
      const dropped = dropCourseBlock(p, index, 5);
      expect(ids(dropped).slice(4, 6)).toEqual([
        "l2-call-to-heel",
        "l2-position-change",
      ]);
      expect(validateObediencePlan(dropped)).toEqual([]);
    }
    expect(canDropCourseBlock(p, 3, 4)).toBe(false);
  });
  it("Level 3 enforces two Heeling sections while Level 4 has no separate Heeling to add", () => {
    const p = addHeelingSection(configured(3));
    expect(canAddHeelingSection(p)).toBe(false);
    expect(validateObediencePlan(p)).toEqual([]);
    expect(canAddHeelingSection(configured(4))).toBe(false);
    expect(courseBlocks(configured(4)).every((b) => !b.locked)).toBe(true);
  });
  it("Level 5 selected Heeling combination stays together when either member moves", () => {
    let p = addHeelingSection(configured(5));
    p = {
      ...p,
      items: p.items.map((i, n) =>
        n === 0 ? { ...i, exerciseFinished: false } : i,
      ),
    };
    expect(courseBlocks(p)[0].items).toHaveLength(2);
    for (const index of [0, 1]) {
      const moved = moveCourseBlock(p, index, 1);
      expect(ids(moved).slice(1, 3)).toEqual([
        "l5-heeling-figure-8",
        "l5-find-front",
      ]);
      const dropped = dropCourseBlock(p, index, 6);
      const heel = dropped.items.findIndex(
        (i) => i.exerciseId === "l5-heeling-figure-8" && i.segment === 1,
      );
      expect(dropped.items[heel + 1].exerciseId).toBe("l5-find-front");
      expect(validateObediencePlan(dropped)).toEqual([]);
    }
    expect(
      p.items.filter((i) => i.exerciseId === "l5-heeling-figure-8"),
    ).toHaveLength(2);
  });
  it("removing the Figure 8 section requires choosing another section", () => {
    const p = addHeelingSection(configured(5));
    p.judgeOptions.level5FigureEightSegment = "2";
    const reduced = removeHeelingSection(p, p.items.length - 1);
    expect(reduced.judgeOptions.level5FigureEightSegment).toBeUndefined();
    expect(validateObediencePlan(reduced).map((i) => i.code)).toContain(
      "L5_FIGURE_8_SECTION_REQUIRED",
    );
    expect(removeHeelingSection(p, 0)).toBe(p);
  });
  it("old JSON plans are repaired to fixed positions and linked order when opened", () => {
    const p = initialProject();
    p.level = 2;
    p.plan = configured(2);
    p.plan.items.reverse().forEach((i, n) => (i.performanceOrder = n + 1));
    const parsed = parseProject(JSON.stringify(p));
    expect(
      validateObediencePlan({
        ...parsed.plan,
        judgeName: "Judge",
        trialRoundId: "1",
      }),
    ).toEqual([]);
    expect(ids(normalizeCoursePlan(p.plan))).toEqual([
      "l2-on-leash-heeling",
      "l2-figure-8",
      "l2-handler-exam",
      "l2-call-to-heel",
      "l2-position-change",
      "l2-recall-over-jump",
      "l2-leave-for-leash",
      "l2-honor",
    ]);
  });
});
