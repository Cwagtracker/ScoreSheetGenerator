import {
  PDFDocument,
  PDFPage,
  StandardFonts,
  rgb,
  type PDFFont,
} from "pdf-lib";

export interface RallyPdfRound {
  id: string;
  class_name: string;
  class_type: string;
  judge_name: string;
  round_number?: number;
  blank_header?: boolean;
}

export interface RallyPdfLine {
  selectionId: string;
  roundId: string;
  handler: string;
  dog: string;
  registration: string;
  division?: string | null;
  entryType?: string | null;
  jumpHeight?: string | null;
  runningPosition: number | null;
}

export interface RallyCourseMapUpload {
  bytes: Uint8Array;
  mimeType: string;
  fileName: string;
}

const isRallyRound = (round: RallyPdfRound) => {
  const type = round.class_type.toLowerCase();
  const name = round.class_name.toLowerCase();
  return (
    type === "rally" ||
    type === "zoom" ||
    name.includes("rally") ||
    name.includes("zoom")
  );
};

const fitText = (
  font: PDFFont,
  value: string,
  maximumWidth: number,
  preferredSize = 9,
) => {
  let size = preferredSize;
  while (size > 6 && font.widthOfTextAtSize(value, size) > maximumWidth)
    size -= 0.5;
  return size;
};

const drawValue = (
  page: PDFPage,
  font: PDFFont,
  value: string,
  x: number,
  y: number,
  maximumWidth: number,
) => {
  const cleaned = value.trim() || "";
  page.drawText(cleaned, {
    x,
    y,
    size: fitText(font, cleaned, maximumWidth),
    font,
    color: rgb(0.08, 0.18, 0.25),
    maxWidth: maximumWidth,
  });
};

async function drawCourseMap(
  output: PDFDocument,
  page: PDFPage,
  upload: RallyCourseMapUpload,
) {
  const box = { x: 27, y: 423, width: 300, height: 175 };
  page.drawRectangle({ ...box, color: rgb(1, 1, 1) });
  const padding = 5;
  const availableWidth = box.width - padding * 2;
  const availableHeight = box.height - padding * 2;
  const mime = upload.mimeType.toLowerCase();

  if (mime.includes("pdf") || upload.fileName.toLowerCase().endsWith(".pdf")) {
    const source = await PDFDocument.load(upload.bytes);
    const [embedded] = await output.embedPdf(source, [0]);
    const scale = Math.min(
      availableWidth / embedded.width,
      availableHeight / embedded.height,
    );
    const width = embedded.width * scale;
    const height = embedded.height * scale;
    page.drawPage(embedded, {
      x: box.x + (box.width - width) / 2,
      y: box.y + (box.height - height) / 2,
      width,
      height,
    });
  } else {
    const image =
      mime.includes("png") || upload.fileName.toLowerCase().endsWith(".png")
        ? await output.embedPng(upload.bytes)
        : await output.embedJpg(upload.bytes);
    const scale = Math.min(
      availableWidth / image.width,
      availableHeight / image.height,
    );
    const width = image.width * scale;
    const height = image.height * scale;
    page.drawImage(image, {
      x: box.x + (box.width - width) / 2,
      y: box.y + (box.height - height) / 2,
      width,
      height,
    });
  }

  page.drawRectangle({
    ...box,
    borderColor: rgb(0.35, 0.45, 0.52),
    borderWidth: 0.6,
  });
}

function drawWritingLayout(page: PDFPage, font: PDFFont, bold: PDFFont) {
  const navy = rgb(0.08, 0.18, 0.25),
    rule = rgb(0.55, 0.64, 0.69);
  const text = (
    value: string,
    x: number,
    y: number,
    size = 7,
    fontChoice = font,
  ) => page.drawText(value, { x, y, size, font: fontChoice, color: navy });
  const band = (label: string, x: number, y: number, width: number) => {
    page.drawRectangle({ x, y, width, height: 17, color: navy });
    page.drawText(label, {
      x: x + 5,
      y: y + 5,
      size: 7,
      font: bold,
      color: rgb(1, 1, 1),
    });
  };
  band("COURSE MAP", 27, 598, 300);
  page.drawRectangle({
    x: 27,
    y: 423,
    width: 300,
    height: 175,
    borderColor: rule,
    borderWidth: 0.6,
  });
  text("Insert the course map or draw it here.", 33, 584, 7);
  text("Numbered stages, Start, Finish and joined signs.", 33, 572, 7);
  band("DEDUCTION REMINDERS", 343, 598, 242);
  const reminders = [
    "1+  Heeling / position faults; minor crooked sits exempt",
    "1-3  Handler foot cue",
    "3  Extra cue (exceptions apply); retry; cone knocked over",
    "4  Dropped food - course deduction",
    "5  Wrong-direction turn; loud / intimidating cue",
    "7  Each excess retry - course deduction",
    "10  Listed retry-eligible errors: NQ if not retried",
    "NQ  Missed exercise; elimination; continuous barking",
    "NQ  Final exercise deduction of 10 points",
    "RETRY  Success: replace prior points with 3 + new faults",
  ];
  reminders.forEach((line, i) => text(line, 347, 584 - i * 15.3, 8.8));
  text("Selected examples; exercise-specific rules apply.", 347, 433, 7.2);
  band("STAGE NOTES - KEEP ORIGINAL AND RETRY NOTES SEPARATE", 27, 398, 558);
  for (let column = 0; column < 2; column++) {
    const x = 27 + column * 285,
      top = 398,
      width = 273,
      header = 18,
      rowHeight = 25;
    const edges = [0, 23, 128, 233, 273];
    page.drawRectangle({
      x,
      y: top - header,
      width,
      height: header,
      color: rgb(0.92, 0.95, 0.96),
    });
    for (const edge of edges)
      page.drawLine({
        start: { x: x + edge, y: top },
        end: { x: x + edge, y: top - header - 11 * rowHeight },
        thickness: 0.45,
        color: rule,
      });
    for (let row = 0; row <= 11; row++)
      page.drawLine({
        start: { x, y: top - header - row * rowHeight },
        end: { x: x + width, y: top - header - row * rowHeight },
        thickness: 0.45,
        color: rule,
      });
    text("STG", x + 3, top - 12, 6.5, bold);
    text("FAULT / NOTES", x + 28, top - 12, 6.5, bold);
    text("RETRY NOTES", x + 133, top - 12, 6, bold);
    text("FINAL", x + 238, top - 12, 6, bold);
    for (let row = 0; row < 11; row++)
      text(
        String(column * 11 + row + 1),
        x + 6,
        top - header - row * rowHeight - 15,
        8,
        bold,
      );
  }
  const entryLine = (
    label: string,
    x: number,
    y: number,
    width: number,
    size = 7,
  ) => {
    text(label, x, y, size, bold);
    const start = x + bold.widthOfTextAtSize(label, size) + 6;
    page.drawLine({
      start: { x: start, y: y - 2 },
      end: { x: x + width, y: y - 2 },
      thickness: 0.5,
      color: rule,
    });
  };
  entryLine("RETRIES USED:", 27, 92, 174);
  entryLine("LIMIT:", 219, 92, 130);
  text("TIME:", 367, 92, 7, bold);
  const time = "______ : ______ . ______";
  text(time, 585 - font.widthOfTextAtSize(time, 8), 92, 8);
  [
    "STATION DEDUCTIONS",
    "OTHER COURSE POINTS",
    "TIME FAULTS",
    "EXCESS RETRY POINTS",
  ].forEach((label, index) => {
    const x = 27 + index * 142;
    text(label, x, 76, 6.8, bold);
    page.drawLine({
      start: { x, y: 63 },
      end: { x: Math.min(x + 132, 585), y: 63 },
      thickness: 0.5,
      color: rule,
    });
  });
  entryLine("TOTAL DEDUCTED:", 27, 49, 162, 6.8);
  entryLine("FINAL SCORE (100 - TOTAL DEDUCTIONS):", 205, 49, 190, 6.8);
  const result = "RESULT: Q / NQ / ABS / FEO";
  text(result, 585 - bold.widthOfTextAtSize(result, 6.8), 49, 6.8, bold);
  entryLine("Reason:", 27, 21, 273, 7);
  entryLine("Judge signature:", 312, 21, 273, 7);
}

export async function createRallyScoreSheetPdf(
  logoBytes: Uint8Array,
  rounds: RallyPdfRound[],
  lines: RallyPdfLine[],
  trialName: string,
  date: string,
  courseMaps: Record<string, RallyCourseMapUpload | undefined> = {},
) {
  const output = await PDFDocument.create();
  const font = await output.embedFont(StandardFonts.Helvetica);
  const bold = await output.embedFont(StandardFonts.HelveticaBold);
  const logo = await output.embedPng(logoBytes);
  const rallyRounds = rounds.filter(isRallyRound);

  for (const round of rallyRounds) {
    const roundLines = lines
      .filter((line) => line.roundId === round.id)
      .sort(
        (left, right) =>
          (left.runningPosition ?? Number.MAX_SAFE_INTEGER) -
            (right.runningPosition ?? Number.MAX_SAFE_INTEGER) ||
          left.handler.localeCompare(right.handler) ||
          left.dog.localeCompare(right.dog),
      );
    const printableLines =
      roundLines.length > 0
        ? roundLines
        : [
            {
              selectionId: `blank-${round.id}`,
              roundId: round.id,
              handler: "",
              dog: "",
              registration: "",
              runningPosition: null,
            },
          ];

    for (const line of printableLines) {
      const page = output.addPage([612, 792]);
      const logoScale = Math.min(96 / logo.width, 84 / logo.height);
      page.drawImage(logo, {
        x: 500 + (96 - logo.width * logoScale) / 2,
        y: 700 + (84 - logo.height * logoScale) / 2,
        width: logo.width * logoScale,
        height: logo.height * logoScale,
      });
      const navy = rgb(0.08, 0.18, 0.25);
      const rule = rgb(0.62, 0.7, 0.74);
      // Preserve the official logo at upper right while replacing the legacy
      // title and identification boxes around it.
      page.drawRectangle({
        x: 0,
        y: 720,
        width: 500,
        height: 72,
        color: rgb(1, 1, 1),
      });
      page.drawText("C-Wags RALLY", {
        x: 27,
        y: 757,
        size: 23,
        font: bold,
        color: navy,
      });
      page.drawText("JUDGE'S MAP & SCORE SHEET", {
        x: 27,
        y: 734,
        size: 10.5,
        font: bold,
        color: navy,
      });
      page.drawLine({
        start: { x: 27, y: 722 },
        end: { x: 480, y: 722 },
        thickness: 0.6,
        color: rule,
      });
      page.drawRectangle({
        x: 0,
        y: 590,
        width: 612,
        height: 100,
        color: rgb(1, 1, 1),
      });
      page.drawRectangle({
        x: 0,
        y: 690,
        width: 500,
        height: 30,
        color: rgb(1, 1, 1),
      });
      const field = (
        label: string,
        value: string,
        x: number,
        y: number,
        width: number,
      ) => {
        page.drawRectangle({
          x: x - 4,
          y: y - 7,
          width: width + 8,
          height: 31,
          color: rgb(0.965, 0.98, 0.985),
          borderColor: rule,
          borderWidth: 0.45,
        });
        page.drawText(label, {
          x,
          y: y + 12,
          size: 6.8,
          font: bold,
          color: navy,
        });
        drawValue(page, font, value, x, y, width);
      };

      field("HOST / EVENT", trialName, 27, 694, 310);
      field("DATE", date, 359, 694, 126);
      field("JUDGE", round.judge_name || "", 27, 660, 270);
      field(
        "RALLY / ROUND",
        round.blank_header
          ? ""
          : `${round.class_name} / Round ${round.round_number || 1}`,
        311,
        660,
        140,
      );
      field("DIVISION", line.division || "", 465, 660, 54);
      field(
        "ENTRY TYPE",
        round.blank_header ? "" : (line.entryType || "").toUpperCase(),
        531,
        660,
        54,
      );
      field("C-Wags REGISTRATION", line.registration || "", 27, 626, 135);
      field(
        "JUMP HEIGHT",
        line.jumpHeight ? `${line.jumpHeight}\"` : "",
        174,
        626,
        64,
      );
      field("HANDLER", line.handler || "", 250, 626, 146);
      field("DOG", line.dog || "", 410, 626, 175);

      drawWritingLayout(page, font, bold);
      const map = courseMaps[round.id];
      if (map) await drawCourseMap(output, page, map);

      // The supplied worksheet is intentionally a host-created form rather
      // than an approved C-WAGS form. Keep that distinction explicit while
      // identifying the exact competitor/run on every page.
      page.drawRectangle({
        x: 26,
        y: 0,
        width: 560,
        height: 14,
        color: rgb(1, 1, 1),
      });
      page.drawText(
        "Host-created Rally judge worksheet - verify scoring against the current C-Wags Rally Rules.",
        {
          x: 27,
          y: 8,
          size: 6.5,
          font,
          color: rgb(0.08, 0.18, 0.25),
        },
      );
      if ((line.entryType || "").toLowerCase() === "feo") {
        page.drawText("FEO - SCORE IS NOT RECORDED OR PLACED", {
          x: 300,
          y: 734,
          size: 8,
          font: bold,
          color: rgb(0.75, 0.2, 0.05),
        });
      }
    }
  }

  return new Uint8Array(await output.save());
}
