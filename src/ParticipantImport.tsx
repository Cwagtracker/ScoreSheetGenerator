import { useState } from "react";
import {
  groupParticipantRows,
  parseCsv,
  type ImportResult,
} from "./importRows";
import type { Project } from "./model";
import { publicAsset } from "./assets";
import { importedProjects, batchIssues } from "./batch";

export default function ParticipantImport({
  project,
  batch,
  activeClass,
  busy,
  onLoadAll,
  onEdit,
  onGenerate,
}: {
  project: Project;
  batch: Project[];
  activeClass: number | null;
  busy: boolean;
  onLoadAll: (projects: Project[]) => void;
  onEdit: (index: number) => void;
  onGenerate: () => void;
}) {
  const [result, setResult] = useState<ImportResult>();
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [fileName, setFileName] = useState("");
  async function read(file: File) {
    setError("");
    setResult(undefined);
    setReading(true);
    try {
      if (file.size > 5_000_000)
        throw Error("Choose a spreadsheet under 5 MB.");
      let rows: unknown[][];
      if (/\.csv$/i.test(file.name)) rows = parseCsv(await file.text());
      else if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        rows = await readSheet(file, 1);
      } else throw Error("Choose an Excel .xlsx spreadsheet.");
      const parsed = groupParticipantRows(
        rows,
        project.discipline,
        project.round,
      );
      setResult(parsed);
      setFileName(file.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to read spreadsheet.");
    } finally {
      setReading(false);
    }
  }
  const issues = batchIssues(batch);
  return (
    <section className="batch-import" id="batch-upload">
      <div className="section-head">
        <span>1</span>
        <h2>Upload your classes · print the whole trial</h2>
      </div>
      <p>
        Start with the sample spreadsheet. Replace the example teams with your
        competitors, then repeat the class block for every class and round. All
        classes will print together in one PDF.
      </p>
      <div className="import-actions">
        <a
          className="button"
          href={publicAsset("sample-trial-grouped.xlsx")}
          download
        >
          Download sample spreadsheet
        </a>
      </div>
      <div className="sample-layout">
        <div>
          <strong>Set up each class like this</strong>
          <p className="hint">
            Enter Class, then Judge, then Round on separate rows. Add these six
            headers: Reg Number, Handler, Dog Call Name, Reg/FEO, Division, Jump
            Height. Fill in all participants, then repeat the block for every
            round in the trial.
          </p>
        </div>
        <div
          className="import-table"
          tabIndex={0}
          role="region"
          aria-label="Sample spreadsheet setup"
        >
          <table>
            <tbody>
              <tr>
                <th colSpan={6}>Starter</th>
              </tr>
              <tr>
                <td colSpan={6}>Casey Rowan</td>
              </tr>
              <tr>
                <td colSpan={6}>Round 1</td>
              </tr>
              <tr>
                {[
                  "Reg Number",
                  "Handler",
                  "Dog Call Name",
                  "Reg/FEO",
                  "Division",
                  "Jump Height",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
              <tr>
                {["26-9001-01", "Alex Carter", "Maple", "Reg", "A", "8"].map(
                  (v, i) => (
                    <td key={i}>{v}</td>
                  ),
                )}
              </tr>
              <tr>
                {["26-9002-01", "Sam Rivera", "Pippin", "Reg", "B", "12"].map(
                  (v, i) => (
                    <td key={i}>{v}</td>
                  ),
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p className="hint">
        The sample has two Rally, two Obedience and two Scent classes. Division
        is required for Rally (A, B, TO or JR). Include jump height in inches
        for Rally and Obedience. Excel uses the first worksheet. Files stay in
        your browser.
      </p>
      <div className="upload-step">
        <h3>Upload your completed spreadsheet</h3>{" "}
        <label className="button primary">
          {reading ? "Reading spreadsheet…" : "Upload spreadsheet"}
          <input
            className="file"
            type="file"
            accept=".xlsx,.csv"
            disabled={reading || busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void read(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && (
        <p className="validation" role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className="upload-review">
          <p role="status">
            <strong>{fileName}</strong> · {result.rowCount} participants ·{" "}
            {result.groups.length} classes / rounds found.
          </p>
          {result.errors.length > 0 ? (
            <div className="validation" role="alert">
              <strong>
                Fix these rows and upload again. This file has not been added.
              </strong>
              <ul>
                {result.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              <p>
                {result.groups
                  .map(
                    (g) =>
                      `${g.className} · Round ${g.round} (${g.participants.length} teams)`,
                  )
                  .join("; ")}
              </p>
              {result.groups.some((g) => g.warnings.length) && (
                <details>
                  <summary>Check missing details</summary>
                  <ul>
                    {result.groups
                      .flatMap((g) => g.warnings)
                      .map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                  </ul>
                </details>
              )}
              <button
                disabled={busy}
                onClick={() => {
                  onLoadAll(importedProjects(project, result.groups));
                  setResult(undefined);
                }}
              >
                Add all {result.groups.length} classes to the sheets
                {batch.length ? " (replace current batch)" : ""}
              </button>
            </>
          )}
        </div>
      )}
      {batch.length > 0 && (
        <div className="batch-review">
          <h3>
            {batch.length} classes ready to review ·{" "}
            {batch.reduce((n, p) => n + p.participants.length, 0)} entries
          </h3>
          <p className="hint">
            Enter the event name, club and date below once for all classes.
            Select a class to check its details. For Obedience, review the
            course and finalize it before printing.
          </p>
          <div
            className="import-table"
            tabIndex={0}
            role="region"
            aria-label="All imported classes"
          >
            <table>
              <thead>
                <tr>
                  {["Class", "Round", "Judge", "Teams", "Status", ""].map(
                    (h, i) => (
                      <th key={i}>{h}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {batch.map((p, i) => (
                  <tr
                    key={i}
                    className={activeClass === i ? "active-class" : ""}
                  >
                    <td>{p.className}</td>
                    <td>{p.round}</td>
                    <td>{p.judge}</td>
                    <td>{p.participants.length}</td>
                    <td>
                      {p.discipline === "Obedience"
                        ? p.plan.status === "finalized"
                          ? "Finalized"
                          : "Course review needed"
                        : "Ready"}
                    </td>
                    <td>
                      <button
                        aria-label={`Review class ${i + 1}: ${p.className}, round ${p.round}`}
                        onClick={() => onEdit(i)}
                      >
                        {activeClass === i ? "Selected" : "Review"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {issues.length > 0 && (
            <div className="validation">
              <strong>Before downloading:</strong>
              <ul>
                {issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </div>
          )}
          <button
            className="primary"
            disabled={busy || issues.length > 0}
            onClick={onGenerate}
          >
            {busy
              ? "Preparing all classes…"
              : "Download all classes in one PDF"}
          </button>
          <p className="hint">
            Includes every imported class and participant in spreadsheet order.
            Each Scent block prints its stated round. Save a project below to
            keep the complete batch and course plans.
          </p>
        </div>
      )}
    </section>
  );
}
