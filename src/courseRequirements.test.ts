import { it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  defaultObediencePlan,
  validateObediencePlan,
  type ObedienceLevel,
} from "./rules";
import { courseRequirements } from "./courseRequirements";
import RequirementsOverlay from "./RequirementsOverlay";
it("checklist is all clear exactly when the course validator is clear across levels and broken plans", () => {
  for (const level of [1, 2, 3, 4, 5] as ObedienceLevel[]) {
    const original = defaultObediencePlan(level, "1", "");
    original.judgeOptions = {
      level3HeelingRequiredElement: "circle",
      level5FigureEightSegment: "1",
    };
    const cases = [
      original,
      { ...original, items: original.items.slice(1) },
      { ...original, trialRoundId: "" },
      { ...original, judgeOptions: {} },
      { ...original, items: [...original.items, original.items[0]] },
    ];
    for (const plan of cases)
      expect(courseRequirements(plan).every((item) => item.complete)).toBe(
        validateObediencePlan(plan).length === 0,
      );
  }
});
it("required choice ticks automatically after an element is chosen", () => {
  const plan = defaultObediencePlan(3, "1", "");
  expect(
    courseRequirements(plan).find((item) => item.id === "element")?.complete,
  ).toBe(false);
  plan.judgeOptions.level3HeelingRequiredElement = "270-turn";
  expect(courseRequirements(plan).every((item) => item.complete)).toBe(true);
});
it("checklist starts closed while its button reports course readiness", () => {
  const plan = defaultObediencePlan(3, "1", "");
  const pending = renderToStaticMarkup(
    createElement(RequirementsOverlay, {
      requirements: courseRequirements(plan),
      onFinalize: () => {},
    }),
  );
  expect(pending).toContain('aria-expanded="false"');
  expect(pending).not.toContain("<aside");
  expect(pending).not.toContain("All clear");
  plan.judgeOptions.level3HeelingRequiredElement = "circle";
  const ready = renderToStaticMarkup(
    createElement(RequirementsOverlay, {
      requirements: courseRequirements(plan),
      onFinalize: () => {},
    }),
  );
  expect(ready).toContain("All clear");
  expect(ready).toContain('aria-expanded="false"');
  expect(ready).not.toContain("<aside");
});
