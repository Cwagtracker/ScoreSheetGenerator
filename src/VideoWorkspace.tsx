import { useEffect, useState } from "react";
import { publicAsset } from "./assets";
import {
  initialProject,
  newParticipant,
  parseProject,
  type Project,
} from "./model";
import { projectForSheets, type SheetMode } from "./sheetMode";
import { groupParticipantRows, parseCsv } from "./importRows";
import { importedProjects } from "./batch";
import Preview from "./DeferredPreview";
import RequirementsOverlay from "./RequirementsOverlay";
import {
  newVideoCourse,
  moveVideoBlock,
  parseVideoCourses,
  videoBlocks,
  videoExercise,
  videoRequirements,
  VIDEO_RULES,
  type VideoCourse,
  type VideoLevel,
} from "./video";
import { runPdfJob, makeVideoPdfInWorker as makeVideoPdf } from "./pdfJobs";
const save = (bytes: BlobPart, name: string, type: string) => {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
export default function VideoWorkspace({
  visible = true,
}: {
  visible?: boolean;
}) {
  const [courses, setCourses] = useState<VideoCourse[]>(() => [
      newVideoCourse(),
    ]),
    [active, setActive] = useState(0),
    [levelToAdd, setLevelToAdd] = useState<VideoLevel>(1),
    [classNotice, setClassNotice] = useState(""),
    [mode, setMode] = useState<SheetMode>("blank"),
    [preview, setPreview] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const course = courses[active],
    p = course.project,
    requirements = videoRequirements(course),
    ready = requirements.every((r) => r.complete),
    blocks = videoBlocks(course);
  const change = (patch: Partial<VideoCourse>) =>
    setCourses((old) =>
      old.map((c, i) =>
        i === active ? { ...c, ...patch, finalized: false } : c,
      ),
    );
  const update = (patch: Partial<Project>) =>
    change({ project: { ...p, ...patch } });
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    let cancelled = false,
      url = "";
    setPreview("");
    setError("");
    const timer = window.setTimeout(() => {
      void (async () => {
        const response = await fetch(publicAsset("cwags-logo.png"), {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("Unable to load logo.");
        const bytes = await runPdfJob(
          "video",
          [[course], mode, true, new Uint8Array(await response.arrayBuffer())],
          controller.signal,
        );
        if (cancelled) return;
        url = URL.createObjectURL(
          new Blob([bytes as BlobPart], { type: "application/pdf" }),
        );
        setPreview(url);
      })().catch((e) => {
        if (!cancelled) setError(e.message);
      });
    }, 200);
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [course, mode, visible]);
  async function download(all = false) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(publicAsset("cwags-logo.png"));
      if (!response.ok) throw Error("Unable to load logo.");
      const bytes = await makeVideoPdf(
        all ? courses : [course],
        mode,
        false,
        new Uint8Array(await response.arrayBuffer()),
      );
      save(
        bytes as BlobPart,
        all
          ? "cwags-video-all-classes.pdf"
          : `cwags-video-level-${course.level}.pdf`,
        "application/pdf",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create PDF.");
    } finally {
      setBusy(false);
    }
  }
  const field = (
    label: string,
    key: "trial" | "club" | "judge" | "date" | "round",
  ) => (
    <label key={key}>
      {label}
      <input
        type={key === "date" ? "date" : "text"}
        value={p[key]}
        maxLength={200}
        onChange={(e) => update({ [key]: e.target.value })}
      />
    </label>
  );
  const choose = (
    label: string,
    key:
      | "walkPosition"
      | "stayPosition"
      | "leashPosition"
      | "frontPosition"
      | "heelingElement",
    values: string[],
  ) => (
    <label>
      {label}
      <select
        value={course[key]}
        onChange={(e) => change({ [key]: e.target.value })}
      >
        <option value="">Choose…</option>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <main>
      <div className="intro">
        <h1>Video Obedience score sheets</h1>
        <p>Levels 1–3 · Review package · Version 2026-12-06</p>
        <p>
          Arrange the course, make the judge’s selections and finalize. Print
          one page per competitor, or blank sheets for handwriting.
        </p>
        <p className="hint">
          Video Levels 4 and 5: Coming later. Regular Obedience Levels 4 and 5
          are available in the standard sheets section.
        </p>
      </div>
      <section>
        <h2>Choose your sheets</h2>
        <div className="tabs">
          {(
            [
              ["blank", "Blank sheets"],
              ["details", "Event details only"],
              ["participants", "Event details and participants"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              className={mode === value ? "selected" : ""}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="hint">
          Blank sheets need only the level, exercise order and judge’s course
          choices. Header details and competitors stay empty.
        </p>
        <div className="toolbar">
          <button
            onClick={() =>
              save(
                JSON.stringify(courses, null, 2),
                "cwags-video-project.json",
                "application/json",
              )
            }
          >
            Save video project
          </button>
          <label className="button">
            Open video project
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  if (file.size > 5_000_000)
                    throw Error("Project must be under 5 MB.");
                  const loaded = parseVideoCourses(await file.text()).map(
                    (c) => ({
                      ...c,
                      project: parseProject(JSON.stringify(c.project)),
                      finalized: false,
                    }),
                  );
                  setCourses(loaded);
                  setActive(0);
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Invalid project.");
                }
              }}
            />
          </label>
        </div>
      </section>
      {mode === "participants" && (
        <section>
          <h2>Upload participants for all Video classes</h2>
          <p>
            Use the same class-block spreadsheet setup: Class, Judge and Round
            on separate rows, then Reg Number, Handler, Dog Call Name, Reg/FEO,
            Division and Jump Height. Use class names{" "}
            <strong>Obedience 1, Obedience 2 or Obedience 3</strong>. Every
            block becomes a Video class here.
          </p>
          <a href={publicAsset("sample-trial-grouped.xlsx")} download>
            Download the existing sample spreadsheet
          </a>
          <p className="hint">
            Change the sample classes to Obedience 1, 2 or 3; remove Rally,
            Scent and higher-level blocks before uploading here.
          </p>
          <input
            aria-label="Upload Video participants spreadsheet"
            type="file"
            accept=".xlsx,.csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              setError("");
              try {
                if (f.size > 5_000_000)
                  throw Error("Choose a spreadsheet under 5 MB.");
                let rows: unknown[][];
                if (/\.csv$/i.test(f.name)) rows = parseCsv(await f.text());
                else if (/\.xlsx$/i.test(f.name)) {
                  const { readSheet } = await import("read-excel-file/browser");
                  rows = await readSheet(f, 1);
                } else throw Error("Choose .xlsx or .csv.");
                const result = groupParticipantRows(rows, "Obedience", p.round);
                if (result.errors.length) throw Error(result.errors.join(" "));
                if (!result.groups.length) throw Error("No classes found.");
                const projects = importedProjects(p, result.groups);
                if (
                  projects.some(
                    (q) => q.discipline !== "Obedience" || q.level > 3,
                  )
                )
                  throw Error(
                    "This section supports only Obedience 1, 2 and 3. Remove other classes before uploading.",
                  );
                setCourses(
                  projects.map((q) => newVideoCourse(q.level as VideoLevel, q)),
                );
                setActive(0);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Unable to import.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </section>
      )}
      <section>
        <h2>Your Video classes · {courses.length} added</h2>
        <p>
          Editing class {active + 1} of {courses.length}: Video Obedience{" "}
          {course.level}, Round {p.round}. Each class has its own exercise order
          and participants.
        </p>
        <div className="tabs" aria-label="Choose a Video class">
          {courses.map((c, i) => (
            <button
              key={i}
              className={active === i ? "selected" : ""}
              aria-pressed={active === i}
              onClick={() => {
                setActive(i);
                setClassNotice("");
              }}
            >
              Class {i + 1} · Level {c.level} · Round {c.project.round}
            </button>
          ))}
        </div>
        <div className="fields">
          <label>
            Video class
            <select
              value={active}
              onChange={(e) => setActive(Number(e.target.value))}
            >
              {courses.map((c, i) => (
                <option key={i} value={i}>
                  {i + 1}. Video Obedience {c.level} · Round {c.project.round}
                </option>
              ))}
            </select>
          </label>
          <label>
            Level for the new class
            <select
              value={levelToAdd}
              onChange={(e) =>
                setLevelToAdd(Number(e.target.value) as VideoLevel)
              }
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  Video Obedience {n}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              const round = String(
                Math.max(
                  0,
                  ...courses
                    .filter((c) => c.level === levelToAdd)
                    .map((c) => Number(c.project.round) || 0),
                ) + 1,
              );
              setCourses((old) => [
                ...old,
                newVideoCourse(levelToAdd, {
                  ...p,
                  round,
                  participants: [newParticipant()],
                }),
              ]);
              setActive(courses.length);
              setClassNotice(
                `Added class ${courses.length + 1}: Video Obedience ${levelToAdd}, Round ${round}. You are now editing this new class below. Your other classes are still saved in this batch.`,
              );
            }}
          >
            + Add new class to batch
          </button>
          {courses.length > 1 && (
            <button
              onClick={() => {
                setCourses((old) => old.filter((_, i) => i !== active));
                setActive(0);
              }}
            >
              Remove selected class
            </button>
          )}
        </div>
        {classNotice && (
          <p className="notice" role="status">
            {classNotice}
          </p>
        )}
        <p className="hint">
          Use Add new class to prepare another level or round. Select any class
          above to return to it. Download all classes in one PDF includes every
          class listed here, after each course is finalized.
        </p>
      </section>
      <div className="workspace">
        <div>
          <section>
            <h2>Event and course</h2>
            <div className="fields">
              <label>
                Video Obedience level
                <select
                  value={course.level}
                  onChange={(e) =>
                    change(
                      newVideoCourse(Number(e.target.value) as VideoLevel, p),
                    )
                  }
                >
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      Video Obedience {n}
                    </option>
                  ))}
                  <option disabled>Video Obedience 4 · Coming later</option>
                  <option disabled>Video Obedience 5 · Coming later</option>
                </select>
              </label>
              {mode !== "blank" && (
                <>
                  {field("Trial / event", "trial")}
                  {field("Host / club", "club")}
                  {field("Date (optional)", "date")}
                  {field("Judge (optional)", "judge")}
                  {field("Round", "round")}
                </>
              )}
            </div>
            <div className="fields">
              {course.level === 1 &&
                choose("Walk Around position", "walkPosition", ["Sit", "Down"])}
              {course.level === 1 &&
                choose("Stay position", "stayPosition", ["Sit", "Down"])}
              {course.level === 2 && (
                <p className="hint">
                  Stay: Stand, Sit or Down — the handler chooses. No judge
                  selection is required for this exercise.
                </p>
              )}
              {course.level === 2 &&
                choose("Leave Dog for Leash position", "leashPosition", [
                  "Sit",
                  "Down",
                ])}
              {course.level === 3 && (
                <>
                  {choose("Find Front starting position", "frontPosition", [
                    "Sit",
                    "Stand",
                  ])}
                  {choose("Required Heeling element", "heelingElement", [
                    "Circle",
                    "Figure 8",
                    "270-degree turn",
                  ])}
                </>
              )}
            </div>
            <label>
              Judge’s Heeling pattern
              <textarea
                rows={4}
                maxLength={300}
                value={course.heelingInstructions}
                placeholder={
                  course.level === 3
                    ? "Describe 120–160 ft total, turns, changes of pace, required element and final halt-sit."
                    : "Enter the judge’s Heeling pattern instructions."
                }
                onChange={(e) =>
                  change({ heelingInstructions: e.target.value })
                }
              />
            </label>
            <p className="hint">
              These instructions print on the sheet. Heeling retains its
              official points even when split into sections.
            </p>
          </section>
          <section>
            <h2>Exercise order</h2>
            <p className="hint">
              Move a linked pair using its first exercise. Exercises fixed by
              rules have no arrows.
            </p>
            {blocks.map((block, index) => (
              <div className="video-exercise" key={block[0]}>
                <div>
                  <strong>
                    {block
                      .map(
                        (id) =>
                          videoExercise(course, id).name +
                          (id === "heel2"
                            ? " · Section 2"
                            : id === "heel" && course.order.includes("heel2")
                              ? " · Section 1"
                              : ""),
                      )
                      .join(" → ")}
                  </strong>
                  <small>
                    {course.level === 2 &&
                    (index === 0 || index === blocks.length - 1)
                      ? "Fixed by Video rules"
                      : block.length > 1
                        ? "Moves together"
                        : ""}
                  </small>
                </div>
                {!(
                  course.level === 2 &&
                  (index === 0 || index === blocks.length - 1)
                ) && (
                  <div>
                    <button
                      aria-label={`Move ${block[0]} up`}
                      disabled={index === (course.level === 2 ? 1 : 0)}
                      onClick={() =>
                        change(moveVideoBlock(course, block[0], -1))
                      }
                    >
                      ↑
                    </button>
                    <button
                      aria-label={`Move ${block[0]} down`}
                      disabled={
                        index === blocks.length - (course.level === 2 ? 2 : 1)
                      }
                      onClick={() =>
                        change(moveVideoBlock(course, block[0], 1))
                      }
                    >
                      ↓
                    </button>
                  </div>
                )}
              </div>
            ))}
            {course.level === 3 && (
              <>
                <button
                  onClick={() =>
                    change({
                      order: course.order.includes("heel2")
                        ? course.order.filter((id) => id !== "heel2")
                        : [...course.order, "heel2"],
                      combine: [],
                    })
                  }
                >
                  {course.order.includes("heel2")
                    ? "Use one Heeling section"
                    : "Split Heeling into two sections"}
                </button>
                {course.order
                  .filter((id) => ["heel", "heel2"].includes(id))
                  .map((id) => (
                    <label key={id}>
                      <input
                        type="checkbox"
                        checked={course.combine.includes(id)}
                        onChange={(e) =>
                          change({
                            combine: e.target.checked
                              ? [...course.combine, id]
                              : course.combine.filter((x) => x !== id),
                          })
                        }
                      />{" "}
                      Combine{" "}
                      {id === "heel2"
                        ? "Heeling Section 2"
                        : "Heeling" +
                          (course.order.includes("heel2")
                            ? " Section 1"
                            : "")}{" "}
                      with the following exercise
                    </label>
                  ))}
                <p className="hint">
                  Combining links the following exercise for movement. Both
                  Heeling sections share one 25-point score.
                </p>
              </>
            )}
            <RequirementsOverlay
              requirements={requirements}
              onFinalize={() =>
                setCourses((old) =>
                  old.map((c, i) =>
                    i === active ? { ...c, finalized: true } : c,
                  ),
                )
              }
            />
            <p role="status">
              {course.finalized && ready
                ? "Course finalized for printing."
                : "Finish the checklist and select Finalize course."}
            </p>
          </section>
          {mode === "participants" && (
            <section>
              <h2>Participants · printing order</h2>
              {p.participants.map((d, i) => (
                <div className="video-participant" key={d.id}>
                  <div className="fields">
                    {(
                      [
                        "registration",
                        "handler",
                        "dog",
                        "entryType",
                        "jumpHeight",
                      ] as const
                    ).map((key) => (
                      <label key={key}>
                        {
                          {
                            registration: "Reg Number",
                            handler: "Handler",
                            dog: "Dog Call Name",
                            entryType: "Reg/FEO",
                            jumpHeight: "Jump Height",
                          }[key]
                        }
                        <input
                          value={d[key]}
                          maxLength={200}
                          onChange={(e) =>
                            update({
                              participants: p.participants.map((q, j) =>
                                i === j ? { ...q, [key]: e.target.value } : q,
                              ),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    disabled={i === 0}
                    onClick={() => {
                      const next = [...p.participants];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      update({ participants: next });
                    }}
                  >
                    ↑ Move up
                  </button>
                  <button
                    disabled={i === p.participants.length - 1}
                    onClick={() => {
                      const next = [...p.participants];
                      [next[i + 1], next[i]] = [next[i], next[i + 1]];
                      update({ participants: next });
                    }}
                  >
                    ↓ Move down
                  </button>
                  <button
                    disabled={p.participants.length === 1}
                    onClick={() =>
                      update({
                        participants: p.participants.filter((_, j) => i !== j),
                      })
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                disabled={p.participants.length >= 500}
                onClick={() =>
                  update({
                    participants: [...p.participants, newParticipant()],
                  })
                }
              >
                + Add participant
              </button>
            </section>
          )}
          <section>
            <h2>Video judging reminders</h2>
            <p>
              One unedited recording; all exercises and cues visible or audible.
              Level 1: maximum 5 minutes. Level 2: maximum 6 minutes. Ordinary
              pauses are at least one full second. Short or missing pauses are
              tallied per exercise and deducted from the total at 3 points each.
            </p>
            <p>
              Stay timing failures affect the Stay result. Use a numeric score
              for Q or NQ. Use PASSED (NO SCORE) or UNDETERMINED when the
              recording cannot support normal scoring, as described in the
              rules.
            </p>
            <a href={VIDEO_RULES[0]} target="_blank" rel="noreferrer">
              Video Levels 1–2 rules
            </a>{" "}
            ·{" "}
            <a href={VIDEO_RULES[1]} target="_blank" rel="noreferrer">
              Video Level 3 rules
            </a>
          </section>
        </div>
        <aside className="preview-card">
          <h2>Sheet preview</h2>
          {!ready && (
            <p className="heeling-pending-message">
              Course choices are still waiting to be selected before this sheet
              is ready for printing.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          {visible && preview && <Preview url={preview} />}
          <button
            className="primary"
            disabled={busy || !ready || !course.finalized}
            onClick={() => void download()}
          >
            Download selected class PDF
          </button>
          <button
            disabled={
              busy ||
              courses.some(
                (c) =>
                  !c.finalized || videoRequirements(c).some((r) => !r.complete),
              )
            }
            onClick={() => void download(true)}
          >
            Download all classes in one PDF
          </button>
          <p className="hint">
            {projectForSheets(p, mode).participants.length} sheet(s) in this
            class. Preview updates as you edit.
          </p>
        </aside>
      </div>
    </main>
  );
}
