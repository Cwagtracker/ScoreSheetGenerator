import type { Participant } from "./model";
import { orderedParticipants, moveParticipant } from "./participantOrder";
export default function ParticipantOrder({
  people,
  onChange,
  disabled,
}: {
  people: Participant[];
  onChange: (people: Participant[]) => void;
  disabled: boolean;
}) {
  const ordered = orderedParticipants(people);
  return (
    <div className="runner-order">
      <h3>Competitor order</h3>
      <p className="hint">
        Move teams up or down to change their order on the sheets. The preview
        updates automatically. For an imported trial, select the class to review
        first; changes also apply to the whole-trial PDF.
      </p>
      <ol>
        {ordered.map((person, index) => (
          <li key={person.id}>
            <span>
              {person.dog || "Unnamed dog"} ·{" "}
              {person.handler || "Unnamed handler"}
            </span>
            <div>
              <button
                disabled={disabled || index === 0}
                aria-label={`Move ${person.dog || "team " + (index + 1)} up`}
                onClick={() => onChange(moveParticipant(people, person.id, -1))}
              >
                ↑ Up
              </button>
              <button
                disabled={disabled || index === ordered.length - 1}
                aria-label={`Move ${person.dog || "team " + (index + 1)} down`}
                onClick={() => onChange(moveParticipant(people, person.id, 1))}
              >
                ↓ Down
              </button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
