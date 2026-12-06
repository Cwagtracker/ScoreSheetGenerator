import { resolveClass, DIVISIONS } from "./classes";
import { defaultObediencePlan, type ObedienceLevel } from "./rules";
import { newParticipant, type Participant, type Project } from "./model";

export const TEMPLATE_HEADERS = [
  "Class",
  "Judge",
  "C-Wags reg number",
  "Handler",
  "Dog call name",
  "Reg or FEO",
  "Division",
  "Jump height",
];
export type ImportGroup = {
  key: string;
  discipline: Project["discipline"];
  className: string;
  judge: string;
  round: string;
  participants: Participant[];
  warnings: string[];
};
export type ImportResult = {
  groups: ImportGroup[];
  errors: string[];
  rowCount: number;
};
const normal = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const aliases: Record<string, string> = {
  regnumber: "registration",
  regfeo: "entryType",
  class: "class",
  judge: "judge",
  cwagsregnumber: "registration",
  cwagregnumber: "registration",
  cwagsnumber: "registration",
  cwagsregistrationnumber: "registration",
  handler: "handler",
  dogcallname: "dog",
  regorfeo: "entryType",
  entrytype: "entryType",
  jumpheight: "jumpHeight",
  round: "round",
  division: "division",
  runningposition: "position",
  scentrounds: "rounds",
};

// CSV quoting supports commas, embedded newlines, escaped quotes and UTF-8 BOMs.
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else cell += c;
      continue;
    }
    if (c === '"') {
      if (cell || closed)
        throw Error("Unexpected quote in CSV. Save the sheet as CSV again.");
      quoted = true;
    } else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell);
      cell = "";
      closed = false;
      if (c !== ",") {
        rows.push(row);
        row = [];
        if (c === "\r" && text[i + 1] === "\n") i++;
      }
    } else {
      if (closed && c.trim())
        throw Error("Unexpected text after a quoted CSV cell.");
      if (!closed) cell += c;
    }
  }
  if (quoted) throw Error("CSV has an unfinished quoted cell.");
  if (cell || row.length || closed) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
// Expand class / judge / participant-table blocks, retaining source row numbers.
function expandClassBlocks(input: unknown[][]): {
  rows: unknown[][];
  sourceRows: number[];
} {
  const filled = (r: unknown[]) => r.some((v) => String(v ?? "").trim());
  const single = (r: unknown[]) =>
    Boolean(String(r[0] ?? "").trim()) &&
    !r.slice(1).some((v) => String(v ?? "").trim());
  const first = input.findIndex(filled);
  if (first < 0 || input[first].some((v) => aliases[normal(String(v ?? ""))]))
    return { rows: input, sourceRows: input.map((_, n) => n + 1) };
  const headers = [
    ...TEMPLATE_HEADERS,
    "Round",
    "Running position",
    "Scent rounds",
  ];
  const out: unknown[][] = [headers],
    sourceRows = [first + 1];
  let at = first;
  const next = () => {
    while (at < input.length && !filled(input[at])) at++;
  };
  while (at < input.length) {
    next();
    if (at >= input.length) break;
    const start = at;
    if (!single(input[at]))
      throw Error(
        `Row ${at + 1}: put the class name alone in the first cell, followed by the judge and column headings.`,
      );
    const resolved = resolveClass(String(input[at][0]));
    if (!resolved)
      throw Error(`Row ${at + 1}: unknown C-Wags class "${input[at][0]}".`);
    at++;
    next();
    if (
      at >= input.length ||
      !single(input[at]) ||
      aliases[normal(String(input[at][0]))] === "registration"
    )
      throw Error(
        `Row ${start + 1}: add a judge name on the row below the class.`,
      );
    const judge = String(input[at][0]).trim();
    at++;
    next();
    let round = "";
    if (at < input.length && /^round\b/i.test(String(input[at][0]).trim())) {
      const match = String(input[at][0])
        .trim()
        .match(/^round\s*:?\s*(\d+)\s*$/i);
      round = match?.[1] || String(input[at][1] ?? "").trim();
      if (!/^\d+$/.test(round) || Number(round) < 1 || Number(round) > 99)
        throw Error(`Row ${at + 1}: use Round 1, Round 2, etc. (1 to 99).`);
      at++;
      next();
    }
    if (at >= input.length)
      throw Error(
        `Row ${start + 1}: add participant column headings below the judge.`,
      );
    const cols = input[at].map((v) => aliases[normal(String(v ?? ""))] || "");
    const need = [
      "registration",
      "handler",
      "dog",
      "entryType",
      ...(resolved.discipline === "Rally" ? ["division"] : []),
      ...(resolved.discipline !== "Scent" ? ["jumpHeight"] : []),
    ];
    const labels: Record<string, string> = {
      registration: "C-Wags reg number",
      handler: "Handler",
      dog: "Dog call name",
      entryType: "Reg or FEO",
      division: "Division",
      jumpHeight: "Jump height",
    };
    const missing = need.filter((k) => !cols.includes(k));
    if (missing.length)
      throw Error(
        `Row ${at + 1}: missing columns: ${missing.map((k) => labels[k]).join(", ")}.`,
      );
    if (cols.filter(Boolean).some((k, n, all) => all.indexOf(k) !== n))
      throw Error(`Row ${at + 1}: a column heading appears more than once.`);
    at++;
    while (at < input.length) {
      if (!filled(input[at])) {
        at++;
        continue;
      }
      if (single(input[at]) && resolveClass(String(input[at][0]))) break;
      if (single(input[at])) {
        let j = at + 1;
        while (j < input.length && !filled(input[j])) j++;
        if (j < input.length && single(input[j])) {
          j++;
          while (j < input.length && !filled(input[j])) j++;
          if (
            j < input.length &&
            input[j].some(
              (v) => aliases[normal(String(v ?? ""))] === "registration",
            )
          )
            break;
        }
      }
      const values: Record<string, unknown> = Object.fromEntries(
        cols.map((k, n) => [k, input[at][n] ?? ""]),
      );
      values.class = resolved.name;
      values.judge = judge;
      if (!values.round && round) values.round = round;
      out.push(headers.map((h) => values[aliases[normal(h)]] ?? ""));
      sourceRows.push(at + 1);
      at++;
    }
  }
  return { rows: out, sourceRows };
}
export function groupParticipantRows(
  rows: unknown[][],
  discipline: Project["discipline"],
  defaultRound = "1",
): ImportResult {
  const expanded = expandClassBlocks(rows);
  rows = expanded.rows;
  const header = rows.findIndex((row) =>
    row.some((v) => v !== null && String(v).trim()),
  );
  if (header < 0) throw Error("This spreadsheet is empty.");
  const columns = rows[header].map(
    (v) => aliases[normal(String(v ?? ""))] || "",
  );
  const disciplines = rows
    .slice(header + 1)
    .map(
      (row) =>
        resolveClass(String(row[columns.indexOf("class")] ?? ""))?.discipline,
    );
  const hasRally = disciplines.includes("Rally");
  const hasJumps = hasRally || disciplines.includes("Obedience");
  const required = [
    "class",
    "judge",
    "registration",
    "handler",
    "dog",
    "entryType",
    ...(hasRally ? ["division"] : []),
    ...(hasJumps ? ["jumpHeight"] : []),
  ];
  const labels: Record<string, string> = {
    class: "Class",
    judge: "Judge",
    registration: "C-Wags reg number",
    handler: "Handler",
    dog: "Dog call name",
    entryType: "Reg or FEO",
    jumpHeight: "Jump height",
    division: "Division",
  };
  const missing = required.filter((key) => !columns.includes(key));
  if (missing.length)
    throw Error(
      `Missing column${missing.length === 1 ? "" : "s"}: ${missing.map((k) => labels[k]).join(", ")}. Use the downloadable template.`,
    );
  if (columns.filter(Boolean).some((key, n, all) => all.indexOf(key) !== n))
    throw Error(
      "A column heading appears more than once. Keep one column per field.",
    );
  const groups = new Map<string, ImportGroup>(),
    errors: string[] = [];
  let rowCount = 0;
  for (let n = header + 1; n < rows.length; n++) {
    const row = rows[n];
    if (!row.some((v) => v !== null && v !== undefined && String(v).trim()))
      continue;
    rowCount++;
    if (rowCount > 500)
      throw Error("Import at most 500 participant rows at a time.");
    const values = Object.fromEntries(
      columns.map((key, i) => [key, String(row[i] ?? "").trim()]),
    );
    const prefix = `Row ${expanded.sourceRows[n] ?? n + 1}: `;
    const blank = [
      "class",
      "judge",
      "registration",
      "handler",
      "dog",
      "entryType",
    ].filter((k) => !values[k]);
    if (blank.length) {
      errors.push(
        prefix + `missing ${blank.map((k) => labels[k]).join(", ")}.`,
      );
      continue;
    }
    const resolved = resolveClass(values.class);
    if (!resolved) {
      errors.push(
        prefix +
          `Unknown C-Wags class "${values.class}". Use a name from the event Class dropdown or template Classes tab.`,
      );
      continue;
    }
    const rowDiscipline = resolved.discipline;
    values.class = resolved.name;
    if (rowDiscipline === "Rally" && !values.division) {
      errors.push(prefix + "missing Division.");
      continue;
    }
    if (values.division) {
      const division = values.division
        .toUpperCase()
        .replace(/^DIVISION\s+/, "")
        .replace(/\s*\(.*\)$/, "")
        .trim();
      const fullName = DIVISIONS.find(
        ([, label]) => label.toLowerCase() === values.division.toLowerCase(),
      );
      values.division = fullName?.[0] || division;
      if (
        rowDiscipline === "Rally" &&
        !DIVISIONS.some(([code]) => code === values.division)
      ) {
        errors.push(
          prefix +
            "Division must be A, B, TO (Trial Official), or JR (Junior Handler).",
        );
        continue;
      }
    }
    if (Object.values(values).some((v) => v.length > 120)) {
      errors.push(prefix + "cells must be 120 characters or fewer.");
      continue;
    }
    const entry = normal(values.entryType);
    if (!["reg", "regular", "feo"].includes(entry)) {
      errors.push(prefix + "Reg or FEO must be Reg, Regular, or FEO.");
      continue;
    }
    const round = values.round || defaultRound;
    if (!/^\d+$/.test(round) || Number(round) < 1 || Number(round) > 99) {
      errors.push(prefix + "Round must be a whole number from 1 to 99.");
      continue;
    }
    if (
      values.position &&
      (!/^\d+$/.test(values.position) || Number(values.position) < 1)
    ) {
      errors.push(prefix + "Running position must be a positive whole number.");
      continue;
    }
    const height =
      values.jumpHeight?.replace(/\s*(?:inches|inch|in|["″])$/i, "").trim() ||
      "";
    if (
      height &&
      (!/^\d+(?:\.\d+)?$/.test(height) ||
        Number(height) <= 0 ||
        Number(height) > 60)
    ) {
      errors.push(
        prefix +
          "Jump height must be a number of inches (for example 8 or 12). Leave it blank when not applicable.",
      );
      continue;
    }
    let rounds = [1, 2];
    if (values.rounds) {
      const r = normal(values.rounds);
      if (r === "1") rounds = [1];
      else if (r === "2") rounds = [2];
      else if (!["both", "12"].includes(r)) {
        errors.push(
          prefix +
            "Scent rounds must be 1, 2, or Both (relative to the selected starting round).",
        );
        continue;
      }
    }
    const key = JSON.stringify([
      normal(values.class),
      normal(values.judge),
      Number(round),
    ]);
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        className: values.class,
        discipline: rowDiscipline,
        judge: values.judge,
        round: String(Number(round)),
        participants: [],
        warnings: [],
      };
      groups.set(key, group);
    }
    if (
      group.participants.some(
        (p) => normal(p.registration) === normal(values.registration),
      )
    ) {
      errors.push(
        prefix +
          `duplicate C-Wags number ${values.registration} in ${values.class}, round ${round}.`,
      );
      continue;
    }
    if (rowDiscipline !== "Scent" && !height)
      group.warnings.push(
        prefix + "Jump height is blank. Check whether this class needs it.",
      );
    group.participants.push({
      ...newParticipant(),
      handler: values.handler,
      dog: values.dog,
      registration: values.registration,
      entryType: entry === "feo" ? "FEO" : "Regular",
      jumpHeight: height,
      division: values.division || "",
      position: values.position || String(group.participants.length + 1),
      rounds,
    });
  }
  if (!rowCount)
    throw Error(
      "No participant rows found. Add your teams below the header row.",
    );
  return { groups: [...groups.values()], errors, rowCount };
}
export function importGroupPatch(
  p: Project,
  group: ImportGroup,
): Partial<Project> {
  let level = p.level;
  if (group.discipline === "Obedience") {
    const match = group.className.match(
      /^(?:obedience\s*)?(?:level\s*|l\s*)?([1-5])$/i,
    );
    if (!match)
      throw Error("For Obedience, use Class names Level 1 through Level 5.");
    level = Number(match[1]) as ObedienceLevel;
  }
  return {
    discipline: group.discipline,
    className: group.className,
    judge: group.judge,
    round: group.round,
    participants: group.participants.map((p) => ({
      ...p,
      id: crypto.randomUUID(),
    })),
    level,
    plan:
      level === p.level
        ? { ...p.plan, judgeName: group.judge, trialRoundId: group.round }
        : defaultObediencePlan(level, group.round, group.judge),
  };
}
