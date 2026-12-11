import { useId, useState } from "react";
import type { CourseRequirement } from "./courseRequirements";
export default function RequirementsOverlay({
  requirements,
  onFinalize,
}: {
  requirements: CourseRequirement[];
  onFinalize: () => void;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const done = requirements.filter((item) => item.complete).length;
  const clear = done === requirements.length;
  return (
    <>
      <button
        className="requirements-toggle"
        aria-expanded={open}
        aria-controls={`${titleId}-panel`}
        onClick={() => setOpen((value) => !value)}
      >
        Requirements: {done}/{requirements.length} complete
        {clear ? " · All clear" : ""}
      </button>
      {open && (
        <aside
          id={`${titleId}-panel`}
          className="requirements-overlay"
          aria-labelledby={titleId}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              event.stopPropagation();
            }
          }}
        >
          <div className="requirements-title">
            <h3 id={titleId}>Course requirements</h3>
            <button
              aria-label="Close requirements checklist"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <p className="requirements-progress" role="status">
            {clear
              ? "All clear — ready to finalize."
              : `${done} of ${requirements.length} complete. Finish the remaining items below.`}
          </p>
          <p className="hint">
            This checklist updates as you edit the course. Keep it open while
            you work, or close and reopen it at any time.
          </p>
          <ul>
            {requirements.map((item) => (
              <li
                key={item.id}
                className={
                  item.complete ? "requirement-complete" : "requirement-pending"
                }
              >
                <span aria-hidden="true" className="requirement-icon">
                  {item.complete ? "✓" : "○"}
                </span>
                <div>
                  <strong>
                    <span className="sr-only">
                      {item.complete ? "Complete: " : "Required: "}
                    </span>
                    {item.label}
                  </strong>
                  {item.details.map((detail, index) => (
                    <p key={index}>{detail}</p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <button
            className="primary"
            disabled={!clear}
            onClick={() => {
              onFinalize();
              setOpen(false);
            }}
          >
            Finalize course
          </button>
        </aside>
      )}
    </>
  );
}
