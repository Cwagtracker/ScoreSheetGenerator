import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { videoExercise, videoRequirements, type VideoCourse } from "./video";
import { projectForSheets, type SheetMode } from "./sheetMode";
export async function makeVideoPdf(
  courses: VideoCourse[],
  mode: SheetMode,
  preview = false,
  logoBytes?: Uint8Array,
) {
  if (!courses.length) throw Error("Add at least one Video Obedience class.");
  if (!preview)
    for (const c of courses) {
      const pending = videoRequirements(c).filter((r) => !r.complete);
      if (pending.length || !c.finalized)
        throw Error(
          `Video Level ${c.level}: ${pending.map((r) => r.label).join("; ") || "Finalize the course before printing."}`,
        );
    }
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold),
    logo = logoBytes ? await doc.embedPng(logoBytes) : undefined;
  const ink = rgb(0.08, 0.2, 0.23),
    line = rgb(0.58, 0.67, 0.69),
    shade = rgb(0.94, 0.97, 0.97);
  const clean = (value: string) =>
    value
      .replace(/[–—]/g, "-")
      .replace(/[’‘]/g, "'")
      .replace(/[^\x20-\x7e\n]/g, "");
  for (const course of courses) {
    const p = projectForSheets(course.project, mode);
    for (const participant of p.participants) {
      const page = doc.addPage([612, 792]);
      const text = (
        value: string,
        x: number,
        y: number,
        size = 8,
        f: PDFFont = font,
      ) => page.drawText(clean(value), { x, y, size, font: f, color: ink });
      const wrap = (
        value: string,
        width: number,
        size: number,
        f: PDFFont = font,
      ) => {
        const lines: string[] = [];
        for (const para of clean(value).split("\n")) {
          let row = "";
          for (const word of para.split(/\s+/)) {
            const next = row ? `${row} ${word}` : word;
            if (row && f.widthOfTextAtSize(next, size) > width) {
              lines.push(row);
              row = word;
            } else row = next;
          }
          lines.push(row);
        }
        return lines;
      };
      const paragraph = (
        value: string,
        x: number,
        top: number,
        width: number,
        height: number,
        size = 8,
        f: PDFFont = font,
      ) => {
        let lines = wrap(value, width, size, f);
        while (
          (lines.length * (size + 1) > height ||
            lines.some((l) => f.widthOfTextAtSize(l, size) > width)) &&
          size > 5.5
        ) {
          size -= 0.2;
          lines = wrap(value, width, size, f);
        }
        if (
          lines.length * (size + 1) > height ||
          lines.some((l) => f.widthOfTextAtSize(l, size) > width)
        )
          throw Error(
            "Text is too long for this one-page sheet. Shorten the Heeling instructions or participant details.",
          );
        lines.forEach((l, i) =>
          text(l, x, top - size - i * (size + 1), size, f),
        );
      };
      const box = (
        label: string,
        value: string,
        x: number,
        y: number,
        w: number,
      ) => {
        page.drawRectangle({
          x,
          y,
          width: w,
          height: 30,
          borderColor: line,
          borderWidth: 0.5,
        });
        text(label, x + 5, y + 20, 6.5, bold);
        paragraph(value, x + 5, y + 17, w - 10, 15, 9);
      };
      text("C-Wags OBEDIENCE", 27, 755, 22, bold);
      text(
        `VIDEO LEVEL ${course.level} - JUDGE'S SCORE SHEET`,
        27,
        735,
        11,
        bold,
      );
      if (logo) page.drawImage(logo, { x: 515, y: 723, width: 65, height: 52 });
      box(
        "HOST / EVENT",
        [p.club, p.trial].filter(Boolean).join(" / "),
        27,
        690,
        375,
      );
      box("DATE", p.date, 410, 690, 175);
      box("JUDGE", p.judge, 27, 655, 270);
      box(
        "ROUND / VIDEO REFERENCE",
        p.blankHeader ? "" : `Round ${p.round}`,
        305,
        655,
        280,
      );
      box("C-Wags REGISTRATION", participant.registration, 27, 620, 132);
      box("HANDLER", participant.handler, 167, 620, 170);
      box(
        "DOG / JUMP HEIGHT",
        [
          participant.dog,
          participant.jumpHeight ? `Jump: ${participant.jumpHeight}` : "",
          participant.entryType,
        ]
          .filter(Boolean)
          .join(" / "),
        345,
        620,
        240,
      );
      const options = [
        course.level === 1
          ? `Walk Around: ${course.walkPosition || "not selected"}; Stay: ${course.stayPosition || "not selected"}`
          : course.level === 2
            ? `Stay: Stand, Sit or Down (handler's choice); Leave Dog for Leash: ${course.leashPosition || "not selected"}`
            : `Find Front: ${course.frontPosition || "not selected"}; Heeling element: ${course.heelingElement || "not selected"}`,
      ];
      paragraph(options[0], 27, 612, 558, 13, 8, bold);
      paragraph(
        `HEELING PATTERN: ${course.heelingInstructions || "Waiting for the judge to select the Heeling pattern."}`,
        27,
        596,
        558,
        24,
        8,
      );
      paragraph(
        "GENERAL NQ: Anticipation except finish, heeling or Figure 8; continuous barking; food out at wrong time; handler constantly adapts pace; no change of pace by dog and handler; constant tight leash.",
        27,
        568,
        558,
        16,
        6.8,
      );
      text(
        "QUALIFY: 70 / 100 + AT LEAST 50% OF EACH EXERCISE" +
          (course.level === 2 ? " + STAY MUST PASS" : ""),
        27,
        545,
        7.4,
        bold,
      );
      const widths = [180, 254, 32, 46, 46],
        xs = [27, 207, 461, 493, 539, 585],
        top = 534,
        head = 25,
        rowHeight = 386 / course.order.length;
      page.drawRectangle({
        x: 27,
        y: top - head,
        width: 558,
        height: head,
        color: ink,
      });
      [
        "Exercise / procedure",
        "Deductions / judge notes",
        "Max",
        "Lost",
        "Net",
      ].forEach((label, i) =>
        page.drawText(label, {
          x: xs[i] + 4,
          y: top - 15,
          size: 7.4,
          font: bold,
          color: rgb(1, 1, 1),
        }),
      );
      for (const [i, id] of course.order.entries()) {
        const e = videoExercise(course, id);
        if (!e) throw Error("Unknown exercise in course.");
        const y = top - head - i * rowHeight;
        page.drawRectangle({
          x: 27,
          y: y - rowHeight,
          width: 558,
          height: rowHeight,
          color: i % 2 === 0 ? shade : rgb(1, 1, 1),
          borderColor: line,
          borderWidth: 0.45,
        });
        xs.slice(1).forEach((x) =>
          page.drawLine({
            start: { x, y },
            end: { x, y: y - rowHeight },
            color: line,
            thickness: 0.4,
          }),
        );
        const split = course.order.includes("heel2") && e.id === "heel",
          section = split ? ` - Section ${id === "heel2" ? 2 : 1}` : "";
        const linked = course.combine.includes(id) ? " [linked to next]" : "";
        paragraph(
          `${i + 1}. ${e.name}${section}${linked}`,
          31,
          y - 4,
          widths[0] - 8,
          18,
          8,
          bold,
        );
        paragraph(e.procedure, 31, y - 23, widths[0] - 8, rowHeight - 27, 7.2);
        paragraph(e.deductions, 211, y - 4, widths[1] - 8, rowHeight - 21, 7.2);
        text(
          `Time: ______   Short / missing pauses: ____   (${e.pauses})`,
          211,
          y - rowHeight + 6,
          7,
        );
        const max = split
          ? id === "heel2"
            ? "25*"
            : "*"
          : e.points === null
            ? "P/F"
            : String(e.points);
        text(max, 466, y - 17, 8, bold);
        if (split && id === "heel") {
          page.drawRectangle({
            x: 493,
            y: y - rowHeight,
            width: 92,
            height: rowHeight,
            color: rgb(0.87, 0.9, 0.9),
            borderColor: line,
            borderWidth: 0.4,
          });
          text("Shared score", 500, y - 18, 7, bold);
          text("See Section 2", 500, y - 29, 7);
        }
        if (e.points === null) text("P   F", 545, y - 17, 9, bold);
      }
      text(
        course.order.includes("heel2")
          ? "* Split Heeling is ONE shared 25-point score; record its combined score on Section 2."
          : "Record ordinary pause deductions below; do not subtract them again from individual exercise scores.",
        27,
        111,
        7,
      );
      text(
        "EXERCISE NET TOTAL: ______   SHORT / MISSING PAUSES: ____ x 3 = ____   OTHER: ____",
        27,
        95,
        7.5,
        bold,
      );
      text(
        "FINAL SCORE (100 - Total Deductions): ______ / 100",
        27,
        79,
        8.5,
        bold,
      );
      text("TOTAL DEDUCTIONS: ______", 405, 79, 7, bold);
      text(
        "RESULT:  Q  /  NQ  /  PASSED (NO SCORE)  /  UNDETERMINED",
        27,
        63,
        8,
        bold,
      );
      text(
        "Ordinary pauses: at least 1 second. Stay timing failures affect Stay, not the ordinary pause tally.",
        27,
        49,
        7,
      );
      text(
        "No numeric score for PASSED without score or UNDETERMINED. Judge signature: __________________",
        27,
        36,
        7,
      );
      text(
        `Video rules: ${course.level === 3 ? "L3 v1.9.2023 + general L1-L2 rules" : "L1-L2 v6.7.1.2020"}.`,
        27,
        20,
        6.5,
      );
    }
  }
  doc.setTitle("C-Wags Video Obedience Levels 1-3");
  return doc.save();
}
