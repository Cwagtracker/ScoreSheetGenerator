import { it, expect } from "vitest";
import { newParticipant } from "./model";
import { moveParticipant, orderedParticipants } from "./participantOrder";
it("moves a competitor and renumbers every printed position without changing round entries", () => {
  const people = ["Maple", "Pippin", "Scout"].map((dog, i) => ({
    ...newParticipant(),
    dog,
    handler: dog,
    position: String(i + 1),
    rounds: i === 1 ? [2] : [1, 2],
  }));
  const moved = moveParticipant(people, people[2].id, -1);
  expect(moved.map((p) => p.dog)).toEqual(["Maple", "Scout", "Pippin"]);
  expect(moved.map((p) => p.position)).toEqual(["1", "2", "3"]);
  expect(moved[2].rounds).toEqual([2]);
  expect(people[1].dog).toBe("Pippin");
  expect(orderedParticipants(moved).map((p) => p.dog)).toEqual(
    moved.map((p) => p.dog),
  );
  expect(moveParticipant(moved, moved[0].id, -1)).toBe(moved);
});
