import type { ObedienceClassPlan } from "./rules";
import { validateObediencePlan, OBEDIENCE_RULES } from "./rules";
export type CourseRequirement = {
  id: string;
  label: string;
  complete: boolean;
  details: string[];
};
export function courseRequirements(
  plan: ObedienceClassPlan,
): CourseRequirement[] {
  const issues = validateObediencePlan(plan);
  const groups: [string, string, string[]][] = [
    ["ruleset", "Correct rules for the selected level", ["RULESET_MISMATCH"]],
    ["round", "Course is assigned to a round", ["ROUND_REQUIRED"]],
    [
      "exercises",
      "All required exercises are included",
      ["MISSING_EXERCISE", "WRONG_LEVEL_EXERCISE"],
    ],
    [
      "points",
      `One official score per exercise; ${OBEDIENCE_RULES[plan.level].maximumPoints} points total`,
      [
        "DUPLICATE_EXERCISE",
        "CATALOG_TOTAL",
        "INVALID_PERFORMANCE_SEGMENTS",
        "TOO_MANY_PERFORMANCE_SEGMENTS",
      ],
    ],
  ];
  if (plan.level === 1)
    groups.push(["ending", "Greeting is last", ["GREETING_LAST"]]);
  if (plan.level === 2)
    groups.push(
      [
        "opening",
        "Heeling and Figure 8 form the opening block",
        ["L2_HEELING_FIRST"],
      ],
      [
        "linked",
        "Call to Heel is followed by Position Change",
        ["L2_CALL_POSITION_LINK"],
      ],
      [
        "ending",
        "Leave Dog for Leash is followed by Honor at the end",
        ["L2_END_ORDER"],
      ],
    );
  if (plan.level === 3)
    groups.push([
      "element",
      "Choose a circle, Figure 8 or 270-degree turn for Heeling",
      ["L3_HEELING_ELEMENT_REQUIRED"],
    ]);
  if (plan.level === 5)
    groups.push(
      [
        "figure8",
        "Choose the Heeling section containing Figure 8",
        ["L5_FIGURE_8_SECTION_REQUIRED"],
      ],
      [
        "combination",
        "Each combined Heeling section has a following exercise",
        ["L5_HEELING_COMBINATION_INVALID"],
      ],
    );
  const handled = new Set(groups.flatMap((g) => g[2]));
  const checks = groups.map(([id, label, codes]) => {
    const details = issues
      .filter((issue) => codes.includes(issue.code))
      .map((issue) => issue.message);
    return { id, label, complete: details.length === 0, details };
  });
  for (const [index, issue] of issues.entries())
    if (!handled.has(issue.code))
      checks.push({
        id: `extra-${index}`,
        label: issue.message,
        complete: false,
        details: [],
      });
  return checks;
}
