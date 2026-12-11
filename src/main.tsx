import React, { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  initialProject,
  newParticipant,
  parseProject,
  type Project,
} from "./model";
import {
  defaultObediencePlan,
  validateObediencePlan,
  type ObedienceLevel,
} from "./rules";
import { makeScentWorkbook } from "./pdf";
import {
  runPdfJob,
  makePdfInWorker as makePdf,
  makeBatchPdfInWorker as makeBatchPdf,
} from "./pdfJobs";
import ObediencePlanner from "./ObediencePlanner";
import type { RallyCourseMapUpload } from "./rally";
import "./style.css";
import Preview from "./DeferredPreview";
import ParticipantImport from "./ParticipantImport";
import ParticipantOrder from "./CompetitorOrder";
import { CLASS_NAMES, DIVISIONS } from "./classes";
import { publicAsset } from "./assets";
import { normalizeCoursePlan } from "./planner";
import { projectForSheets, type SheetMode } from "./sheetMode";
const VideoWorkspace = lazy(() => import("./VideoWorkspace"));
function App({ active = true }: { active?: boolean }) {
  const [p, setP] = useState(initialProject),
    [mode, setMode] = useState<SheetMode>("blank"),
    [preview, setPreview] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [map, setMap] = useState<RallyCourseMapUpload>(),
    [batchMaps, setBatchMaps] = useState<Record<number, RallyCourseMapUpload>>(
      {},
    ),
    [batch, setBatch] = useState<Project[]>([]),
    [activeClass, setActiveClass] = useState<number | null>(null),
    [batchPreview, setBatchPreview] = useState("");
  const clearBatchPreview = () => {
    setBatchPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return "";
    });
  };
  const update = (patch: Partial<Project>) => {
    clearBatchPreview();
    setBatch((old) =>
      old.map((item, i) => ({
        ...item,
        ...(patch.trial !== undefined ? { trial: patch.trial } : {}),
        ...(patch.club !== undefined ? { club: patch.club } : {}),
        ...(patch.date !== undefined ? { date: patch.date } : {}),
        ...(i === activeClass ? patch : {}),
        ...(i === activeClass && patch.plan
          ? { plan: normalizeCoursePlan(patch.plan) }
          : {}),
      })),
    );

    setP((old) => ({
      ...old,
      ...patch,
      ...(patch.plan ? { plan: normalizeCoursePlan(patch.plan) } : {}),
    }));
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return "";
    });
  };
  const printable = projectForSheets(p, mode);
  const plan = {
    ...p.plan,
    judgeName: printable.judge,
    trialRoundId: printable.round || "1",
  };
  const issues =
    p.discipline === "Obedience" ? validateObediencePlan(plan) : [];
  const heelingPending = issues.some((issue) =>
    ["L3_HEELING_ELEMENT_REQUIRED", "L5_FIGURE_8_SECTION_REQUIRED"].includes(
      issue.code,
    ),
  );
  const heelingMessage =
    "The Heeling pattern is still waiting to be selected before this sheet is ready for printing.";
  useEffect(() => {
    if (!active || mode !== "blank") return;
    let cancelled = false;
    let url = "";
    const controller = new AbortController();
    setBusy(true);
    setError("");
    const timer = window.setTimeout(() => {
      void (async () => {
        const response = await fetch(publicAsset("cwags-logo.png"), {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("Unable to load the sheet logo.");
        const logo = new Uint8Array(await response.arrayBuffer());
        const bytes = await runPdfJob(
          "single",
          [projectForSheets(p, "blank"), map, undefined, logo, undefined, true],
          controller.signal,
        );
        if (cancelled) return;
        url = URL.createObjectURL(
          new Blob([bytes as BlobPart], { type: "application/pdf" }),
        );
        setPreview(url);
      })()
        .catch((e) => {
          if (!cancelled)
            setError(
              e instanceof Error ? e.message : "Unable to preview sheet.",
            );
        })
        .finally(() => {
          if (!cancelled) setBusy(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [active, mode, p, map]);
  const save = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  async function generate(draftPreview = false, source = printable) {
    setBusy(true);
    setError("");
    try {
      const logo = new Uint8Array(
        await (await fetch(publicAsset("cwags-logo.png"))).arrayBuffer(),
      );
      const bytes = await makePdf(
        draftPreview
          ? { ...printable, plan: { ...printable.plan, status: "draft" } }
          : source,
        map,
        undefined,
        logo,
      );
      if (preview) URL.revokeObjectURL(preview);
      setPreview(
        URL.createObjectURL(
          new Blob([bytes as BlobPart], { type: "application/pdf" }),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF could not be created.");
    } finally {
      setBusy(false);
    }
  }
  async function generateBatch() {
    setBusy(true);
    setError("");
    try {
      const bytes = await makeBatchPdf(batch, undefined, batchMaps);
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      clearBatchPreview();
      setBatchPreview(URL.createObjectURL(blob));
      save(blob, "cwags-all-classes.pdf");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to create batch.");
    } finally {
      setBusy(false);
    }
  }
  const chooseClass = (index: number) => {
    setMode("participants");
    setActiveClass(index);
    setP(batch[index]);
    setMap(batchMaps[index]);
    document
      .getElementById("class-setup")
      ?.scrollIntoView({ behavior: "smooth" });
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return "";
    });
  };
  function field(label: string, key: keyof Project, type = "text") {
    return (
      <label>
        {label}
        <input
          type={type}
          value={String(p[key])}
          maxLength={120}
          onChange={(e) => update({ [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <>
      <header>
        <a className="brand" href="#main">
          <img src={publicAsset("cwags-logo.png")} alt="C-Wags" />
          <span>
            Score Sheet Studio<small>RALLY · OBEDIENCE · SCENT</small>
          </span>
        </a>
        <span className="local">● Works entirely in your browser</span>
      </header>
      <main id="main">
        <div className="intro">
          <h1>Print your C-Wags score sheets</h1>
          <p>Choose how much you want to fill in before printing.</p>
          <small>Version 2026-12-11 · Loading reliability update</small>
        </div>
        <section className="sheet-choices" aria-label="Sheet type">
          <h2>Choose your sheets</h2>
          <div className="sheet-choice-grid">
            {(
              [
                [
                  "blank",
                  "1. Blank sheets",
                  "Leave the header and competitor spaces empty for handwriting. For Obedience, select the class and arrange the exercises.",
                ],
                [
                  "details",
                  "2. Event details only",
                  "Fill in any header details: trial, host, date, judge, class and round. Competitor spaces stay blank.",
                ],
                [
                  "participants",
                  "3. Event details and participants",
                  "Use the sample spreadsheet to enter every class and round, then download the whole trial in one PDF.",
                ],
              ] as const
            ).map(([value, title, description]) => (
              <button
                key={value}
                aria-pressed={mode === value}
                className={
                  mode === value ? "sheet-choice selected" : "sheet-choice"
                }
                onClick={() => {
                  setMode(value);
                  setPreview("");
                  clearBatchPreview();
                  if (value !== "participants") setActiveClass(null);
                  else if (batch.length) {
                    setActiveClass(0);
                    setP(batch[0]);
                    setMap(batchMaps[0]);
                  }
                }}
              >
                <strong>{title}</strong>
                <span>{description}</span>
              </button>
            ))}
          </div>
        </section>
        {mode === "participants" && (
          <>
            <ParticipantImport
              project={p}
              batch={batch}
              activeClass={activeClass}
              busy={busy}
              onEdit={chooseClass}
              onGenerate={() => void generateBatch()}
              onLoadAll={(projects) => {
                setBatch(projects);
                setBatchMaps({});
                setActiveClass(0);
                setP(projects[0]);
                setMap(undefined);
                setPreview("");
                clearBatchPreview();
                setError("");
              }}
            />
            {batchPreview && (
              <section className="batch-output">
                <h2>Your complete trial PDF</h2>
                <a
                  className="button download"
                  href={batchPreview}
                  download="cwags-all-classes.pdf"
                >
                  Download all classes again
                </a>{" "}
                <a href={batchPreview} target="_blank" rel="noreferrer">
                  Open full-size PDF
                </a>
                {active && <Preview url={batchPreview} />}
              </section>
            )}
          </>
        )}
        <section className="workflow-heading">
          <h2>
            {mode === "blank"
              ? "Blank sheets"
              : mode === "details"
                ? "Fill in the event header"
                : "Review event details and courses"}
          </h2>
          <p>
            {mode === "blank"
              ? "No date, judge, round, host or trial name is needed. Choose the discipline; Obedience also needs its class and exercise order. All other boxes print empty."
              : mode === "details"
                ? "Fill in only the header details you want printed. Leave any other boxes empty for handwriting. No competitors are included."
                : "Upload your classes above, then review the event details and each Obedience course below. Event name, host and date apply to the whole batch."}
          </p>
        </section>
        <div className="toolbar">
          <button
            onClick={() =>
              save(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        ...p,
                        sheetMode: mode,
                        ...(batch.length ? { batch } : {}),
                      },
                      null,
                      2,
                    ),
                  ],
                  {
                    type: "application/json",
                  },
                ),
                "cwags-project.json",
              )
            }
          >
            Save project
          </button>
          <label className="button">
            Open saved project
            <input
              className="file"
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                try {
                  const f = e.target.files?.[0];
                  if (f) {
                    if (f.size > 2_000_000)
                      throw Error("Project file must be under 2 MB.");
                    const text = await f.text();
                    const parsed = parseProject(text);
                    const saved = JSON.parse(text).batch;
                    const projects: Project[] = Array.isArray(saved)
                      ? saved.map((item: unknown) =>
                          parseProject(JSON.stringify(item)),
                        )
                      : [];
                    if (projects.length > 100)
                      throw Error("Too many classes in project.");
                    setBatch(projects);
                    setBatchMaps({});
                    setActiveClass(projects.length ? 0 : null);
                    setP(projects[0] || parsed);
                    setMode(
                      parsed.sheetMode ||
                        (projects.length ? "participants" : "details"),
                    );
                    setPreview("");
                    clearBatchPreview();
                    setMap(undefined);
                    setError("");
                  }
                } catch (err) {
                  setError(String(err));
                }
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <p className="hint">
          Save your project to keep all classes and course plans. Unsaved work
          is lost when this tab closes or reloads. Course maps are temporary;
          add them again after opening a saved project.
        </p>
        <div className="workspace" id="class-setup">
          <div>
            <section>
              {activeClass !== null && (
                <a href="#batch-upload">
                  ← Back to all classes and batch download
                </a>
              )}
              <div className="section-head">
                <span>1</span>
                <h2>
                  {mode === "blank" ? "Discipline & course" : "Event & class"}
                  {activeClass !== null
                    ? ` · Batch class ${activeClass + 1}`
                    : ""}
                </h2>
              </div>
              <div className="tabs" role="group" aria-label="Discipline">
                {(["Rally", "Obedience", "Scent"] as const).map((d) => (
                  <button
                    aria-pressed={p.discipline === d}
                    className={p.discipline === d ? "selected" : ""}
                    key={d}
                    onClick={() =>
                      update({
                        discipline: d,
                        className:
                          d === "Obedience"
                            ? `Obedience ${p.level}`
                            : d === "Rally"
                              ? "Starter"
                              : "Patrol 1",
                      })
                    }
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="fields">
                {mode !== "blank" && (
                  <>
                    {field("Trial / event name", "trial")}
                    {field("Host / club", "club")}
                    {field("Event date", "date", "date")}
                    {field("Judge (optional)", "judge")}
                  </>
                )}
                {p.discipline === "Obedience" ? (
                  <label>
                    Obedience level
                    <select
                      value={p.level}
                      onChange={(e) => {
                        const level = Number(e.target.value) as ObedienceLevel;
                        update({
                          level,
                          className: `Obedience ${level}`,
                          plan: defaultObediencePlan(level, p.round, p.judge),
                        });
                      }}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          Obedience {n}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : mode !== "blank" ? (
                  <label>
                    Class
                    <select
                      value={p.className}
                      onChange={(e) => update({ className: e.target.value })}
                    >
                      {!CLASS_NAMES[p.discipline].some(
                        (name) => name === p.className,
                      ) && (
                        <option value={p.className}>
                          {p.className} (saved name)
                        </option>
                      )}
                      {CLASS_NAMES[p.discipline].map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {mode !== "blank" &&
                  field(
                    p.discipline === "Scent" ? "Starting round" : "Round",
                    "round",
                    "number",
                  )}
              </div>
              {p.discipline === "Scent" && (
                <>
                  <h3>Print layout</h3>
                  <div className="tabs">
                    {([1, 2] as const).map((n) => (
                      <button
                        key={n}
                        aria-pressed={p.roundsPerSheet === n}
                        className={p.roundsPerSheet === n ? "selected" : ""}
                        onClick={() => update({ roundsPerSheet: n })}
                      >
                        {n} round{n === 2 ? "s" : ""} per sheet
                      </button>
                    ))}
                  </div>
                  <p className="hint">
                    Paired rounds keep each dog aligned. A blank round row means
                    the dog is not entered.
                  </p>
                </>
              )}
              {p.discipline === "Rally" && (
                <label className="upload">
                  Optional course map · PDF, JPG or PNG
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 10_000_000) {
                        setError("Map must be under 10 MB.");
                        return;
                      }
                      const upload = {
                        bytes: new Uint8Array(await f.arrayBuffer()),
                        fileName: f.name,
                        mimeType: f.type,
                      };
                      setMap(upload);
                      if (activeClass !== null)
                        setBatchMaps((old) => ({
                          ...old,
                          [activeClass]: upload,
                        }));
                      clearBatchPreview();
                      setPreview("");
                    }}
                  />
                  <span className="hint">
                    Temporary browser-only storage. First PDF page is used.{" "}
                    {map?.fileName}
                  </span>
                  {map && (
                    <button
                      onClick={() => {
                        setMap(undefined);
                        if (activeClass !== null)
                          setBatchMaps((old) => {
                            const next = { ...old };
                            delete next[activeClass];
                            return next;
                          });
                        clearBatchPreview();
                        setPreview("");
                      }}
                    >
                      Remove map
                    </button>
                  )}
                </label>
              )}
            </section>
            {p.discipline === "Obedience" && (
              <ObediencePlanner
                plan={plan}
                onChange={(next) => update({ plan: next })}
                onPreview={() => void generate(true)}
                onSaveDraft={(next) => {
                  update({ plan: next });
                  save(
                    new Blob(
                      [
                        JSON.stringify(
                          {
                            ...p,
                            plan: next,
                            sheetMode: mode,
                            ...(batch.length
                              ? {
                                  batch: batch.map((item, i) =>
                                    i === activeClass
                                      ? { ...p, plan: next }
                                      : item,
                                  ),
                                }
                              : {}),
                          },
                          null,
                          2,
                        ),
                      ],
                      {
                        type: "application/json",
                      },
                    ),
                    "cwags-project.json",
                  );
                }}
              />
            )}
            {mode === "participants" && (
              <section>
                <div className="section-head">
                  <span>{p.discipline === "Obedience" ? "03" : "02"}</span>
                  <h2>Participants (optional)</h2>
                </div>
                <p className="hint">
                  You can print sheets without participant details and fill them
                  in by hand at the event. Leave the fields below empty, or add
                  teams if you want prefilled sheets.
                </p>

                {p.participants.map((d, index) => (
                  <fieldset key={d.id}>
                    <legend>Team {index + 1}</legend>
                    <div className="fields">
                      {(
                        [
                          ["Handler", "handler"],
                          ["Dog", "dog"],
                          ["C-Wags number", "registration"],
                          ["Division", "division"],
                          ["Entry type", "entryType"],

                          ...(p.discipline !== "Scent"
                            ? [["Jump height", "jumpHeight"]]
                            : []),
                        ] as [string, keyof typeof d][]
                      ).map(([label, key]) => (
                        <label key={key}>
                          {label}
                          {key === "division" && p.discipline !== "Scent" ? (
                            <select
                              value={d.division}
                              onChange={(e) =>
                                update({
                                  participants: p.participants.map((x) =>
                                    x.id === d.id
                                      ? { ...x, division: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            >
                              <option value="">Choose division</option>
                              {d.division &&
                                !DIVISIONS.some(
                                  ([code]) => code === d.division,
                                ) && (
                                  <option value={d.division}>
                                    {d.division}
                                  </option>
                                )}
                              {DIVISIONS.map(([code, label]) => (
                                <option key={code} value={code}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          ) : key === "entryType" ? (
                            <select
                              value={d.entryType}
                              onChange={(e) =>
                                update({
                                  participants: p.participants.map((x) =>
                                    x.id === d.id
                                      ? { ...x, entryType: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            >
                              <option value="Regular">Regular</option>
                              <option value="FEO">FEO</option>
                            </select>
                          ) : (
                            <input
                              maxLength={100}
                              value={String(d[key])}
                              onChange={(e) =>
                                update({
                                  participants: p.participants.map((x) =>
                                    x.id === d.id
                                      ? { ...x, [key]: e.target.value }
                                      : x,
                                  ),
                                })
                              }
                            />
                          )}
                        </label>
                      ))}
                    </div>
                    {p.discipline === "Scent" && (
                      <label>
                        Round
                        <select
                          value={
                            p.roundsPerSheet === 1
                              ? "1"
                              : d.rounds.length === 2
                                ? "both"
                                : String(d.rounds[0] || 1)
                          }
                          onChange={(e) =>
                            update({
                              participants: p.participants.map((person) =>
                                person.id === d.id
                                  ? {
                                      ...person,
                                      rounds:
                                        e.target.value === "both"
                                          ? [1, 2]
                                          : [Number(e.target.value)],
                                    }
                                  : person,
                              ),
                            })
                          }
                        >
                          <option value="1">
                            Round {Number(p.round) || 1}
                          </option>
                          {p.roundsPerSheet === 2 && (
                            <>
                              <option value="2">
                                Round {(Number(p.round) || 1) + 1}
                              </option>
                              <option value="both">Both rounds</option>
                            </>
                          )}
                        </select>
                        <span className="hint">
                          Choose which round this dog is entered in. Select a
                          two-round sheet above to enter both.
                        </span>
                      </label>
                    )}
                    <button
                      className="text-button"
                      disabled={p.participants.length === 1}
                      onClick={() =>
                        update({
                          participants: p.participants.filter(
                            (x) => x.id !== d.id,
                          ),
                        })
                      }
                    >
                      Remove team
                    </button>
                  </fieldset>
                ))}
                <button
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
          </div>
          <aside>
            <div className="preview-card">
              <div className="eyebrow">READY FOR THE RING</div>
              <h2>Your printable sheets</h2>
              <p>
                {mode === "participants" &&
                p.participants.some(
                  (d) =>
                    d.handler.trim() || d.dog.trim() || d.registration.trim(),
                )
                  ? `${p.participants.length} team${p.participants.length === 1 ? "" : "s"}`
                  : "Blank sheets · fill in by hand"}{" "}
                · {p.discipline}
              </p>
              <p className="hint">
                US Letter · Clear scoring spaces
                <br />
                {p.discipline === "Obedience"
                  ? "Trial Management layout: one participant per page."
                  : "Professional judge sheet layout."}
              </p>
              <p className="hint">
                Participant details are optional. Blank sheets can be
                handwritten at the event.
              </p>
              <button
                className="primary"
                disabled={busy || issues.length > 0}
                onClick={() => void generate()}
              >
                {busy ? "Preparing PDF…" : "Preview score sheets"}
              </button>
              {p.discipline === "Scent" && (
                <button
                  onClick={async () => {
                    try {
                      const logo = new Uint8Array(
                        await (
                          await fetch(publicAsset("cwags-logo.png"))
                        ).arrayBuffer(),
                      );
                      save(
                        new Blob(
                          [makeScentWorkbook(printable, logo) as BlobPart],
                          {
                            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                          },
                        ),
                        "Scent-Score-Sheets.xlsx",
                      );
                    } catch (e) {
                      setError(String(e));
                    }
                  }}
                >
                  Download Scent Excel
                </button>
              )}
              {mode === "participants" && p.participants.length > 1 && (
                <ParticipantOrder
                  people={p.participants}
                  disabled={busy || issues.length > 0}
                  onChange={(people) => {
                    const next = { ...p, participants: people };
                    update({ participants: people });
                    void generate(false, projectForSheets(next, mode));
                  }}
                />
              )}
              {preview && (
                <>
                  {issues.length === 0 && (
                    <>
                      <a
                        className="button download"
                        href={preview}
                        download="cwags-score-sheets.pdf"
                      >
                        Download PDF
                      </a>
                      <a href={preview} target="_blank" rel="noreferrer">
                        Open full-size preview
                      </a>
                    </>
                  )}
                  {heelingPending && (
                    <p className="heeling-pending-message" role="status">
                      {heelingMessage}
                    </p>
                  )}
                  <div
                    className="sheet-preview-frame"
                    tabIndex={heelingPending ? 0 : undefined}
                    aria-label={
                      heelingPending ? heelingMessage : "Sheet preview"
                    }
                  >
                    {active && <Preview url={preview} />}
                    {heelingPending && (
                      <div className="preview-pending-hover" aria-hidden="true">
                        {heelingMessage}
                      </div>
                    )}
                  </div>
                </>
              )}
              <p className="hint">
                Preview the completed PDF before downloading.
              </p>
            </div>
          </aside>
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
        <footer>
          <strong>Made for trial hosts and judges.</strong>
          <p>
            This independently produced tool is not an official C-Wags product.
            Verify current{" "}
            <a href="https://c-wags.org" target="_blank" rel="noreferrer">
              C-Wags rules and forms
            </a>{" "}
            before use. Obedience uses the September 2020 ruleset verified in
            the source reference on October 16, 2026. No account, database, or
            server storage. Project JSON files stay where you save them.
          </p>
        </footer>
      </main>
    </>
  );
}
function Studio() {
  const [section, setSection] = useState<"standard" | "video">("standard");
  const [videoOpened, setVideoOpened] = useState(false);
  return (
    <>
      <nav className="studio-sections" aria-label="Score sheet program">
        <button
          aria-pressed={section === "standard"}
          onClick={() => setSection("standard")}
        >
          Rally · Obedience · Scent
        </button>
        <button
          aria-pressed={section === "video"}
          onClick={() => {
            setVideoOpened(true);
            setSection("video");
          }}
        >
          Video Obedience · Levels 1–3
        </button>
      </nav>
      <div hidden={section !== "standard"}>
        <App active={section === "standard"} />
      </div>
      <div hidden={section !== "video"}>
        {videoOpened && (
          <Suspense fallback={<p role="status">Loading Video Obedience…</p>}>
            <VideoWorkspace visible={section === "video"} />
          </Suspense>
        )}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Studio />
  </React.StrictMode>,
);
