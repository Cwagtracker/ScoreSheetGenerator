import type { Participant } from "./model";
export function orderedParticipants(people: Participant[]) {
  return [...people].sort(
    (a, b) =>
      (Number(a.position) || Number.MAX_SAFE_INTEGER) -
        (Number(b.position) || Number.MAX_SAFE_INTEGER) ||
      a.handler.localeCompare(b.handler),
  );
}
export function moveParticipant(
  people: Participant[],
  id: string,
  direction: -1 | 1,
) {
  const ordered = orderedParticipants(people);
  const index = ordered.findIndex((p) => p.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= ordered.length) return people;
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  return ordered.map((p, i) => ({ ...p, position: String(i + 1) }));
}
