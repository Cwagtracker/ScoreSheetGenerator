// Standard display names and ordering from the read-only reference's
// src/lib/cwagsClassNames.ts. Games intentionally excluded.
export const CLASS_NAMES = {
  Rally: ["Starter", "Advanced", "Pro", "ARF", "Zoom 1", "Zoom 1.5", "Zoom 2"],
  Obedience: [
    "Obedience 1",
    "Obedience 2",
    "Obedience 3",
    "Obedience 4",
    "Obedience 5",
  ],
  Scent: [
    "Patrol 1",
    "Detective 2",
    "Investigator 3",
    "Super Sleuth 4",
    "Private Investigator",
    "Detective Diversions",
    "Ranger 1",
    "Ranger 2",
    "Ranger 3",
    "Ranger 4",
    "Ranger 5",
    "Dasher 3",
    "Dasher 4",
    "Dasher 5",
    "Dasher 6",
  ],
} as const;
export type Discipline = keyof typeof CLASS_NAMES;
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9.]/g, "");
export function resolveClass(
  input: string,
): { discipline: Discipline; name: string } | undefined {
  const cleaned = input.trim().replace(/^(?:League|C-?WAGS)\s+/i, "");
  const aliases: Record<string, string> = {
    patrol: "Patrol 1",
    detective: "Detective 2",
    investigator: "Investigator 3",
    supersleuth: "Super Sleuth 4",
    privateinv: "Private Investigator",
    detdiversions: "Detective Diversions",
    overseers: "Detective Diversions",
    prorally: "Pro",
    rallystarter: "Starter",
    rallyadvanced: "Advanced",
    rallypro: "Pro",
    rallyarf: "ARF",
  };
  let name = aliases[key(cleaned)] || cleaned;
  const level = cleaned.match(
    /^(?:level\s*|obedience\s*(?:level\s*)?|l\s*)([1-5])$/i,
  );
  if (level) name = `Obedience ${level[1]}`;
  const scentLevel = cleaned.match(/^scent\s*(?:level\s*)?([1-4])$/i);
  if (scentLevel) name = CLASS_NAMES.Scent[Number(scentLevel[1]) - 1];
  for (const discipline of Object.keys(CLASS_NAMES) as Discipline[]) {
    const canonical = CLASS_NAMES[discipline].find((n) => key(n) === key(name));
    if (canonical) return { discipline, name: canonical };
  }
}
export const DIVISIONS = [
  ["A", "Division A (Beginner)"],
  ["B", "Division B (Experienced)"],
  ["TO", "Trial Official"],
  ["JR", "Junior Handler"],
] as const;
