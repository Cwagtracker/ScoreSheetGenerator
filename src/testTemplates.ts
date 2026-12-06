import { readFileSync } from "node:fs";
import type { OfficialObediencePdfTemplates } from "./reference/obediencePdf";
export const testTemplates = Object.fromEntries(
  [1, 2, 3, 4, 5].map((level) => [
    level,
    new Uint8Array(
      readFileSync(`public/templates/obedience-pdf/level-${level}.pdf`),
    ),
  ]),
) as OfficialObediencePdfTemplates;
