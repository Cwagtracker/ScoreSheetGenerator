import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type XLSX from "xlsx-js-style";
import { publicAsset } from "./assets";
import { createRallyScoreSheetPdf, type RallyCourseMapUpload } from "./rally";
import {
  createDisciplineScoreSheetPdf,
  type OfficialObediencePdfTemplates,
} from "./reference/obediencePdf";
import { createScentScoreSheetWorkbook } from "./reference/scentWorkbook";
import { buildScentPages } from "./scent";
import { validateObediencePlan } from "./rules";
import type { Project } from "./model";
export function scentPages(p: Project) {
  const start = Number(p.round) || 1;
  const rounds = Array.from({ length: p.roundsPerSheet }, (_, i) => ({
    id: String(i + 1),
    class_name: p.className,
    class_type: "scent",
    judge_name: p.judge,
    trial_day_id: p.date,
    round_number: start + i,
  }));
  const lines = p.participants
    .filter((d) => d.handler.trim() || d.dog.trim() || d.registration.trim())
    .flatMap((d) =>
      d.rounds
        .filter((r) => r <= p.roundsPerSheet)
        .map((r) => ({
          entryId: d.id,
          selectionId: `${d.id}-${r}`,
          roundId: String(r),
          handler: d.handler,
          dog: d.dog,
          registration: d.registration,
          runningPosition: Number(d.position) || null,
        })),
    );
  return buildScentPages(rounds, lines, p.roundsPerSheet);
}
export function makeScentWorkbook(p: Project, logo?: Uint8Array) {
  return createScentScoreSheetWorkbook(
    scentPages(p),
    p.date,
    logo,
    undefined,
    p.blankHeader,
  );
}
// Scent XLSX is the original deliverable. The same styled cell model supplies
// the standalone PDF preview, retaining its columns, merges and print scale.
async function scentPdf(p: Project, logo?: Uint8Array) {
  const sheets: XLSX.WorkSheet[] = [];
  createScentScoreSheetWorkbook(
    scentPages(p),
    p.date,
    logo,
    (s) => sheets.push(s),
    p.blankHeader,
  );
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold),
    image = logo ? await doc.embedPng(logo) : undefined;
  const clean = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "-");
  const color = (hex: string) => {
    const h = hex.replace("#", "").slice(-6);
    return rgb(
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255,
    );
  };
  for (const sheet of sheets) {
    const page = doc.addPage([612, 792]),
      cols = sheet["!cols"] || [],
      rows = sheet["!rows"] || [],
      merges = sheet["!merges"] || [];
    const widths = Array.from(
        { length: 20 },
        (_, c) => ((cols[c]?.wch || 8) * 7 + 5) * 0.375,
      ),
      left = (612 - widths.reduce((a, b) => a + b, 0)) / 2,
      xs = [left],
      ys = [756];
    for (const w of widths) xs.push(xs.at(-1)! + w);
    for (const row of rows) ys.push(ys.at(-1)! - (row.hpt || 36) * 0.5);
    for (let r = 0; r < rows.length; r++)
      for (let c = 0; c < 20; c++) {
        const merge = merges.find(
          (m) => r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c,
        );
        if (merge && (merge.s.r !== r || merge.s.c !== c)) continue;
        const er = merge?.e.r ?? r,
          ec = merge?.e.c ?? c;
        const cell = sheet[String.fromCharCode(65 + c) + (r + 1)];
        if (!cell) continue;
        const style = cell.s as any;
        const x = xs[c],
          top = ys[r],
          w = xs[ec + 1] - x,
          h = top - ys[er + 1];
        page.drawRectangle({
          x,
          y: top - h,
          width: w,
          height: h,
          color: color(style?.fill?.fgColor?.rgb || "FFFFFF"),
          ...(style?.border
            ? { borderColor: rgb(0, 0, 0), borderWidth: 0.35 }
            : {}),
        });
        const value = clean(String(cell.v ?? ""));
        if (!value) continue;
        const f = style?.font?.bold ? bold : font;
        let size = (style?.font?.sz || 18) * 0.5;
        let lines: string[] = [];
        const wrap = () => {
          const out: string[] = [];
          for (const paragraph of value.split("\n")) {
            let line = "";
            for (const word of paragraph.split(/\s+/)) {
              const next = line ? `${line} ${word}` : word;
              if (line && f.widthOfTextAtSize(next, size) > w - 4) {
                out.push(line);
                line = word;
              } else line = next;
            }
            out.push(line);
          }
          return out;
        };
        if (
          style?.alignment?.wrapText === false ||
          /^Round \d+ - Scent \d+$/.test(value)
        ) {
          while (size > 5 && f.widthOfTextAtSize(value, size) > w - 4)
            size -= 0.25;
          lines = [value];
        } else {
          lines = wrap();
          while (
            size > 5 &&
            (lines.length * (size + 1) > h - 3 ||
              lines.some((s) => f.widthOfTextAtSize(s, size) > w - 4))
          ) {
            size -= 0.25;
            lines = wrap();
          }
        }
        lines = lines.slice(0, Math.max(1, Math.floor((h - 2) / (size + 1))));
        const start =
          style?.alignment?.vertical === "top"
            ? top - size - 3
            : top - (h - lines.length * (size + 1)) / 2 - size;
        lines.forEach((line, n) => {
          const align = style?.alignment?.horizontal;
          const tx =
            align === "center"
              ? x + (w - f.widthOfTextAtSize(line, size)) / 2
              : align === "right"
                ? x + w - f.widthOfTextAtSize(line, size) - 2
                : x + 2;
          page.drawText(line, {
            x: tx,
            y: start - n * (size + 1),
            size,
            font: f,
            color: rgb(0, 0, 0),
          });
        });
      }
    if (image) {
      const frameW = xs[3] - xs[0],
        frameH = ys[1] - ys[4],
        scale = Math.min(
          (frameW - 4) / image.width,
          (frameH - 4) / image.height,
        );
      page.drawImage(image, {
        x: xs[0] + (frameW - image.width * scale) / 2,
        y: ys[4] + (frameH - image.height * scale) / 2,
        width: image.width * scale,
        height: image.height * scale,
      });
    }
  }
  return doc.save();
}
export async function makePdf(
  p: Project,
  map?: RallyCourseMapUpload,
  rallyLogo?: Uint8Array,
  logo?: Uint8Array,
  obedienceTemplates?: OfficialObediencePdfTemplates,
  showTemplateIfIncomplete = false,
) {
  const eventTitle = [p.trial.trim(), p.club.trim()]
    .filter(Boolean)
    .join(" · ");
  const round = {
    id: p.round,
    blank_header: p.blankHeader,
    class_name: p.className,
    class_type: p.discipline.toLowerCase(),
    judge_name: p.judge,
    round_number: Number(p.round) || 1,
  };
  const lines = p.participants.map((d) => ({
    selectionId: d.id,
    roundId: p.round,
    handler: d.handler,
    dog: d.dog,
    registration: d.registration,
    division: d.division,
    entryType: d.entryType,
    jumpHeight: d.jumpHeight,
    runningPosition: Number(d.position) || null,
  }));
  if (p.discipline === "Rally") {
    const bytes =
      logo ||
      rallyLogo ||
      new Uint8Array(
        await (await fetch(publicAsset("cwags-logo.png"))).arrayBuffer(),
      );
    return createRallyScoreSheetPdf(
      bytes,
      [round],
      lines,
      eventTitle,
      p.date,
      map ? { [p.round]: map } : {},
    );
  }
  if (p.discipline === "Scent") return scentPdf(p, logo);
  const plan = { ...p.plan, judgeName: p.judge, trialRoundId: p.round };
  const issues = validateObediencePlan(plan);
  if (issues.length && !showTemplateIfIncomplete)
    throw Error(issues.map((i) => i.message).join(" "));
  const templates = obedienceTemplates || {
    [p.level]: new Uint8Array(
      await (
        await fetch(publicAsset(`templates/obedience-pdf/level-${p.level}.pdf`))
      ).arrayBuffer(),
    ),
  };
  return createDisciplineScoreSheetPdf(
    [round],
    lines,
    eventTitle,
    p.date,
    templates,
    logo,
    { [p.round]: plan },
    {
      draftPreview: plan.status !== "finalized",
      pendingHeelingPreview: showTemplateIfIncomplete,
    },
  );
}
