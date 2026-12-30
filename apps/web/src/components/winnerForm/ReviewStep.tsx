import { useState } from "react";

import { Button } from "@/components/ui/button";

import { type Answers, STEP_TITLES, type StepId } from "./answers";
import { maskTaxNumber, NOT_ANSWERED, reviewSections } from "./review";

interface ReviewStepProps {
  answers: Answers;
  steps: StepId[];
  /** Go back to a page to change its answers. */
  onEdit: (step: StepId) => void;
}

/** Every answer the winner gave, grouped by page, for them to check before they finish. */
export function ReviewStep({ answers, steps, onEdit }: ReviewStepProps) {
  const [showTaxNumbers, setShowTaxNumbers] = useState(false);
  const sections = reviewSections(answers, steps);
  const hasTaxNumbers = sections.some((section) =>
    section.groups.some((group) => group.rows.some((row) => row.sensitive)),
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Check your answers. They are copied onto your documents exactly as shown.
        </p>
        {hasTaxNumbers && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={showTaxNumbers}
            onClick={() => setShowTaxNumbers((shown) => !shown)}
          >
            {showTaxNumbers ? "Hide tax numbers" : "Show tax numbers"}
          </Button>
        )}
      </div>

      {sections.map((section) => (
        <section
          key={section.step}
          aria-labelledby={`review-${section.step}`}
          className="flex flex-col gap-4 rounded-lg border p-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 id={`review-${section.step}`} className="text-base font-semibold">
              {STEP_TITLES[section.step]}
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Edit ${STEP_TITLES[section.step]}`}
              onClick={() => onEdit(section.step)}
            >
              Edit
            </Button>
          </div>

          {section.groups.map((group) => (
            <div key={group.title} className="flex flex-col gap-2">
              <h4 className="text-sm font-medium text-muted-foreground">{group.title}</h4>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                {section.step === "signature" && group.title === "Signature" && (
                  <div className="contents">
                    <dt className="text-muted-foreground">Your signature</dt>
                    <dd>
                      <SignaturePreview signature={answers.signature} />
                    </dd>
                  </div>
                )}
                {group.rows.map((row) => (
                  <div key={row.label} className="contents">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd
                      className={
                        row.value === NOT_ANSWERED
                          ? "text-muted-foreground italic"
                          : "break-words whitespace-pre-wrap"
                      }
                    >
                      {row.sensitive && !showTaxNumbers && row.value !== NOT_ANSWERED
                        ? maskTaxNumber(row.value)
                        : row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

function SignaturePreview({ signature }: { signature: Answers["signature"] }) {
  if (!signature) return <span className="text-muted-foreground italic">{NOT_ANSWERED}</span>;
  if (signature.kind === "typed") {
    return <span className="font-serif text-xl italic">{signature.text}</span>;
  }
  return (
    <img
      src={signature.image}
      alt="Your drawn signature"
      className="h-16 rounded border bg-white"
    />
  );
}
