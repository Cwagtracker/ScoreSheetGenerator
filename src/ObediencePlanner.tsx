import {
  OBEDIENCE_RULES,
  OBEDIENCE_GENERAL_NON_QUALIFYING,
  validateObediencePlan,
  type ObedienceClassPlan,
} from "./rules";
import { useState } from "react";
import RequirementsOverlay from "./RequirementsOverlay";
import { courseRequirements } from "./courseRequirements";
import {
  blockForItem,
  canMoveCourseBlock,
  moveCourseBlock,
  canDropCourseBlock,
  dropCourseBlock,
  canAddHeelingSection,
  addHeelingSection,
  removeHeelingSection,
} from "./planner";
export default function ObediencePlanner({
  plan,
  onChange,
  onPreview,
  onSaveDraft,
}: {
  plan: ObedienceClassPlan;
  onChange: (p: ObedienceClassPlan) => void;
  onPreview: () => void;
  onSaveDraft: (p: ObedienceClassPlan) => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const rules = OBEDIENCE_RULES[plan.level],
    issues = validateObediencePlan(plan),
    split = rules.exercises.find((e) => e.allowsPerformanceSegments);
  const edit = (next: ObedienceClassPlan) =>
    onChange({ ...next, status: "draft" });
  const option = (key: string, value: string) =>
    edit({ ...plan, judgeOptions: { ...plan.judgeOptions, [key]: value } });
  return (
    <section className="management-planner">
      <div className="section-head">
        <span>02</span>
        <h2>Judge's course planner</h2>
      </div>
      <RequirementsOverlay
        requirements={courseRequirements(plan)}
        onFinalize={() => onChange({ ...plan, status: "finalized" })}
      />
      <div className="plan-heading">
        <strong>Obedience {plan.level}</strong>
        <span>
          {rules.maximumPoints} points · {rules.qualifyingPoints} to qualify
        </span>
        <span>Revision {plan.revision}</span>
        <span className={plan.status === "finalized" ? "valid" : "validation"}>
          {plan.status === "finalized"
            ? "Finalized"
            : plan.status === "submitted"
              ? "Submitted"
              : "Draft"}
        </span>
      </div>
      <p className="hint">
        Drag rows into the judge's order, or use the arrow buttons. Moving a row
        changes performance order only; official points and exercise identity
        cannot be edited.
      </p>
      {split && (
        <div className="management-info">
          <strong>One Heeling exercise, one score:</strong>{" "}
          {split.maximumPerformanceSegments === 2
            ? "At this level, the judge may keep Heeling together or divide it between two course locations."
            : "At this level, the judge may divide Heeling among multiple course locations."}{" "}
          Added sections do <strong>not</strong> create another exercise or add
          points. Every section shares the one official {split.maximumPoints}
          -point maximum; the judge combines deductions from all sections and
          records one final Heeling score with one 50% qualification check.
        </div>
      )}
      {plan.level === 3 && (
        <div className="management-info">
          <label>
            Required Heeling element
            <p>
              Select the element the judge included in at least one Heeling
              section.
            </p>
            <select
              value={plan.judgeOptions.level3HeelingRequiredElement || ""}
              onChange={(e) =>
                option("level3HeelingRequiredElement", e.target.value)
              }
            >
              <option value="">Choose circle, Figure 8, or 270° turn</option>
              <option value="circle">Circle</option>
              <option value="figure-8">Figure 8</option>
              <option value="270-turn">270° turn</option>
            </select>
          </label>
        </div>
      )}
      <ol className="course">
        {plan.items.map((item, index) => {
          const def = rules.exercises.find((e) => e.id === item.exerciseId)!,
            segment = item.segment || 1,
            continuation = Boolean(
              def.allowsPerformanceSegments && segment > 1,
            ),
            block = blockForItem(plan, index)!,
            locked = block.locked,
            follower = block.indices[0] !== index,
            leaderName = rules.exercises.find(
              (e) => e.id === block.items[0].exerciseId,
            )!.name,
            next = plan.items[index + 1],
            nextName =
              rules.exercises.find((e) => e.id === next?.exerciseId)?.name ||
              "next exercise";
          return (
            <li
              key={`${item.exerciseId}-${segment}`}
              className={
                locked ? "course-locked" : follower ? "course-linked" : ""
              }
              draggable={!locked && !follower}
              onDragStart={(e) => {
                if (locked || follower) {
                  e.preventDefault();
                  return;
                }
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", item.exerciseId);
                setDrag(index);
              }}
              onDragEnd={() => setDrag(null)}
              onDragOver={(e) => {
                if (drag !== null && canDropCourseBlock(plan, drag, index))
                  e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag !== null) edit(dropCourseBlock(plan, drag, index));
                setDrag(null);
              }}
            >
              <div>
                <strong>
                  {index + 1}. {def.name}
                  {def.allowsPerformanceSegments ? ` — Section ${segment}` : ""}
                </strong>
                <small>
                  {continuation
                    ? `Continuation of the same ${def.maximumPoints}-point score; no additional points`
                    : def.passFail
                      ? "Pass / Fail"
                      : `${def.maximumPoints} points`}
                </small>
                <details
                  className="exercise-details"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary>Exercise description and deductions</summary>
                  <p>{def.description}</p>
                  <div className="deduction-grid">
                    {(
                      ["nonQualifying", "major", "minor", "slight"] as const
                    ).map((category) =>
                      def.deductions[category]?.length ? (
                        <div key={category}>
                          <strong>
                            {category === "nonQualifying"
                              ? "Non-qualifying"
                              : category}{" "}
                            deductions
                          </strong>
                          <ul>
                            {def.deductions[category]!.map((note) => (
                              <li key={note}>{note}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null,
                    )}
                  </div>
                  <p className="hint">
                    Source: official C-Wags score-sheet template and 2020
                    rulebook, page{def.sourcePages.length > 1 ? "s" : ""}{" "}
                    {def.sourcePages.join(", ")}.
                  </p>
                </details>
                {plan.level === 5 &&
                  item.exerciseId === "l5-heeling-figure-8" && (
                    <div
                      className="import-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        aria-pressed={
                          Number(plan.judgeOptions.level5FigureEightSegment) ===
                          segment
                        }
                        className={
                          Number(plan.judgeOptions.level5FigureEightSegment) ===
                          segment
                            ? "management-selected"
                            : ""
                        }
                        onClick={() =>
                          option("level5FigureEightSegment", String(segment))
                        }
                      >
                        {Number(plan.judgeOptions.level5FigureEightSegment) ===
                        segment
                          ? "Figure 8 is in this section"
                          : "Mark this section for Figure 8"}
                      </button>
                      <button
                        aria-pressed={item.exerciseFinished === false}
                        className={
                          item.exerciseFinished === false
                            ? "management-selected"
                            : ""
                        }
                        disabled={!next || next.exerciseId === item.exerciseId}
                        onClick={() =>
                          edit({
                            ...plan,
                            items: plan.items.map((x, n) =>
                              n === index
                                ? {
                                    ...x,
                                    exerciseFinished:
                                      item.exerciseFinished === false,
                                  }
                                : x,
                            ),
                          })
                        }
                      >
                        {item.exerciseFinished === false
                          ? `Combined with ${nextName}`
                          : "Combine with next exercise"}
                      </button>
                    </div>
                  )}
                <div className="row-badges">
                  {locked && <span>Rule-locked</span>}
                  {item.exerciseId === "l2-call-to-heel" && (
                    <span>Linked block</span>
                  )}
                  {follower && <span>Moves with {leaderName}</span>}
                </div>
                {def.allowsPerformanceSegments &&
                  !continuation &&
                  canAddHeelingSection(plan) && (
                    <button onClick={() => edit(addHeelingSection(plan))}>
                      {def.maximumPerformanceSegments === 2
                        ? "Split Heeling into Two Sections"
                        : "Add Heeling Section"}
                    </button>
                  )}
              </div>
              <div className="arrows">
                {continuation && (
                  <button
                    aria-label={`Remove ${def.name} section ${segment}`}
                    onClick={() => edit(removeHeelingSection(plan, index))}
                  >
                    ×
                  </button>
                )}
                {!locked && !follower && (
                  <>
                    <button
                      aria-label={`Move ${def.name} up`}
                      disabled={
                        locked ||
                        follower ||
                        !canMoveCourseBlock(plan, index, -1)
                      }
                      onClick={() => edit(moveCourseBlock(plan, index, -1))}
                    >
                      ↑
                    </button>
                    <button
                      aria-label={`Move ${def.name} down`}
                      disabled={
                        locked ||
                        follower ||
                        !canMoveCourseBlock(plan, index, 1)
                      }
                      onClick={() => edit(moveCourseBlock(plan, index, 1))}
                    >
                      ↓
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {issues.length > 0 && (
        <div className="validation" role="status">
          <strong>Resolve before finalizing:</strong>
          <ul>
            {issues.map((i, n) => (
              <li key={n}>{i.message}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="management-notes">
        <strong>Judge setup notes</strong>
        <ul>
          {rules.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
      <div className="management-nq">
        <strong>General non-qualifying conditions</strong>
        <p>
          These apply across the score sheet in addition to each exercise's
          specific deductions.
        </p>
        <ul>
          {OBEDIENCE_GENERAL_NON_QUALIFYING.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
      <div className="import-actions">
        <button disabled={issues.length > 0} onClick={onPreview}>
          Preview Score Sheet
        </button>
        <button onClick={() => onSaveDraft({ ...plan, status: "draft" })}>
          Save Draft
        </button>
        <button
          className="management-selected"
          disabled={issues.length > 0}
          onClick={() => onChange({ ...plan, status: "finalized" })}
        >
          Finalize for Printing
        </button>
      </div>
      <p className="hint">
        Save Draft downloads a local project file. Course plans stay in this
        browser tab until saved; no account or trial-management database is
        needed.
      </p>
    </section>
  );
}
