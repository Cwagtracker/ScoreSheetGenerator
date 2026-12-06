import {
  OBEDIENCE_RULES,
  type ObedienceClassPlan,
  type ObedienceClassPlanItem,
} from "./rules";
type Item = ObedienceClassPlanItem;
export type CourseBlock = {
  indices: number[];
  items: Item[];
  locked: boolean;
  label: string;
};
const pairs = [
  ["l2-on-leash-heeling", "l2-figure-8"],
  ["l2-call-to-heel", "l2-position-change"],
];
const isHeeling = (item: Item) => item.exerciseId === "l5-heeling-figure-8";
function linkedItems(items: Item[]): Item[][] {
  const used = new Set<number>(),
    blocks: Item[][] = [];
  items.forEach((item, index) => {
    if (used.has(index)) return;
    const pair = pairs.find((p) => p.includes(item.exerciseId));
    if (pair) {
      const indices = pair.map((id) =>
        items.findIndex((i) => i.exerciseId === id),
      );
      if (indices.every((i) => i >= 0)) {
        if (item.exerciseId === pair[1]) return;
        indices.forEach((i) => used.add(i));
        blocks.push(indices.map((i) => items[i]));
        return;
      }
    }
    used.add(index);
    if (
      isHeeling(item) &&
      item.exerciseFinished === false &&
      items[index + 1] &&
      !isHeeling(items[index + 1])
    ) {
      used.add(index + 1);
      blocks.push([item, items[index + 1]]);
    } else blocks.push([item]);
  });
  return blocks;
}
const renumber = (items: Item[]) =>
  items.map((item, index) => ({ ...item, performanceOrder: index + 1 }));
export function normalizeCoursePlan(
  plan: ObedienceClassPlan,
): ObedienceClassPlan {
  const rules = OBEDIENCE_RULES[plan.level];
  const ordered = [...plan.items].sort(
    (a, b) => a.performanceOrder - b.performanceOrder,
  );
  const fixed = (position: string) =>
    rules.exercises
      .filter((d) => d.fixedPosition === position)
      .flatMap((d) => ordered.filter((i) => i.exerciseId === d.id));
  const first = fixed("first"),
    lastOff = fixed("last-off-leash"),
    last = fixed("last");
  const fixedItems = new Set([...first, ...lastOff, ...last]);
  return {
    ...plan,
    items: renumber([
      ...first,
      ...linkedItems(ordered.filter((i) => !fixedItems.has(i))).flat(),
      ...lastOff,
      ...last,
    ]),
  };
}
export function courseBlocks(plan: ObedienceClassPlan): CourseBlock[] {
  let offset = 0;
  return linkedItems(plan.items).map((items) => {
    const indices = items.map((_, i) => offset + i);
    offset += items.length;
    const fixed = items
      .map(
        (i) =>
          OBEDIENCE_RULES[plan.level].exercises.find(
            (d) => d.id === i.exerciseId,
          )?.fixedPosition,
      )
      .find(Boolean);
    const label =
      fixed === "first"
        ? "Locked first"
        : fixed === "last-off-leash"
          ? "Locked before Honor"
          : fixed === "last"
            ? "Locked last"
            : items.length > 1
              ? "Linked exercises · move together"
              : "";
    return { items, indices, locked: Boolean(fixed), label };
  });
}
export function blockForItem(plan: ObedienceClassPlan, index: number) {
  return courseBlocks(plan).find((b) => b.indices.includes(index));
}
export function canMoveCourseBlock(
  plan: ObedienceClassPlan,
  index: number,
  direction: -1 | 1,
): boolean {
  const blocks = courseBlocks(plan),
    source = blocks.findIndex((b) => b.indices.includes(index)),
    target = source + direction;
  return (
    source >= 0 &&
    target >= 0 &&
    target < blocks.length &&
    !blocks[source].locked &&
    !blocks[target].locked
  );
}
export function moveCourseBlock(
  plan: ObedienceClassPlan,
  index: number,
  direction: -1 | 1,
): ObedienceClassPlan {
  if (!canMoveCourseBlock(plan, index, direction)) return plan;
  const blocks = courseBlocks(plan);
  const source = blocks.findIndex((b) => b.indices.includes(index)),
    target = source + direction;
  [blocks[source], blocks[target]] = [blocks[target], blocks[source]];
  return {
    ...plan,
    status: "draft",
    items: renumber(blocks.flatMap((b) => b.items)),
  };
}
export function canDropCourseBlock(
  plan: ObedienceClassPlan,
  from: number,
  to: number,
): boolean {
  const blocks = courseBlocks(plan),
    source = blocks.findIndex((b) => b.indices.includes(from)),
    target = blocks.findIndex((b) => b.indices.includes(to));
  return (
    source >= 0 &&
    target >= 0 &&
    source !== target &&
    !blocks
      .slice(Math.min(source, target), Math.max(source, target) + 1)
      .some((b) => b.locked)
  );
}
export function dropCourseBlock(
  plan: ObedienceClassPlan,
  from: number,
  to: number,
): ObedienceClassPlan {
  if (!canDropCourseBlock(plan, from, to)) return plan;
  const blocks = courseBlocks(plan),
    source = blocks.findIndex((b) => b.indices.includes(from)),
    target = blocks.findIndex((b) => b.indices.includes(to));
  const [moved] = blocks.splice(source, 1);
  blocks.splice(target, 0, moved);
  return {
    ...plan,
    status: "draft",
    items: renumber(blocks.flatMap((b) => b.items)),
  };
}
export function canAddHeelingSection(plan: ObedienceClassPlan): boolean {
  const def = OBEDIENCE_RULES[plan.level].exercises.find(
    (d) => d.allowsPerformanceSegments,
  );
  if (!def || plan.items.length >= 100) return false;
  const count = plan.items.filter((i) => i.exerciseId === def.id).length;
  return (
    !def.maximumPerformanceSegments || count < def.maximumPerformanceSegments
  );
}
export function addHeelingSection(
  plan: ObedienceClassPlan,
): ObedienceClassPlan {
  if (!canAddHeelingSection(plan)) return plan;
  const def = OBEDIENCE_RULES[plan.level].exercises.find(
    (d) => d.allowsPerformanceSegments,
  )!;
  const segment =
    Math.max(
      ...plan.items
        .filter((i) => i.exerciseId === def.id)
        .map((i) => i.segment || 1),
      0,
    ) + 1;
  return normalizeCoursePlan({
    ...plan,
    status: "draft",
    items: [
      ...plan.items,
      {
        exerciseId: def.id,
        segment,
        exerciseFinished: true,
        performanceOrder: plan.items.length + 1,
      },
    ],
  });
}
export function removeHeelingSection(
  plan: ObedienceClassPlan,
  index: number,
): ObedienceClassPlan {
  const item = plan.items[index],
    def = OBEDIENCE_RULES[plan.level].exercises.find(
      (d) => d.id === item?.exerciseId,
    );
  if (!item || !def?.allowsPerformanceSegments || (item.segment || 1) === 1)
    return plan;
  const judgeOptions = { ...plan.judgeOptions };
  if (
    plan.level === 5 &&
    Number(judgeOptions.level5FigureEightSegment) === item.segment
  )
    delete judgeOptions.level5FigureEightSegment;
  return normalizeCoursePlan({
    ...plan,
    status: "draft",
    judgeOptions,
    items: plan.items.filter((_, n) => n !== index),
  });
}
