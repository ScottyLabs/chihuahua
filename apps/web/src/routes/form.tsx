import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  type Answers,
  emptyAnswers,
  type Errors,
  STEP_TITLES,
  validateStep,
  visibleSteps,
} from "@/components/winnerForm/answers";
import { DetailsStep } from "@/components/winnerForm/DetailsStep";
import { SignatureStep } from "@/components/winnerForm/SignatureStep";
import { TaxStep } from "@/components/winnerForm/TaxStep";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/form")({
  component: WinnerFormPage,
});

/**
 * The form that prize winners fill out.
 *
 * Winners arrive from the link in their prize email. FLOW.md plans a personal link,
 * `/form#invite=...`, whose invite browsers never send to a server. Answers are kept only in this
 * page's memory for now: saving them needs the encrypted storage described in FLOW.md.
 */
function WinnerFormPage() {
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [errors, setErrors] = useState<Errors>({});
  const [attempted, setAttempted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const steps = visibleSteps(answers);
  const step = steps[Math.min(stepIndex, steps.length - 1)] ?? "details";
  const isLast = stepIndex >= steps.length - 1;

  // Warn before leaving, because answers are not saved yet.
  useEffect(() => {
    if (!started || finished) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [started, finished]);

  function update<K extends keyof Answers>(field: K, value: Answers[K]) {
    setStarted(true);
    setAnswers((current) => {
      const next = { ...current, [field]: value };
      // After a failed attempt, keep the messages up to date while the winner fixes them.
      if (attempted) setErrors(validateStep(step, next));
      return next;
    });
  }

  function goTo(index: number) {
    setStepIndex(index);
    setErrors({});
    setAttempted(false);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function next() {
    const found = validateStep(step, answers);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setAttempted(true);
      // Move to the first question that needs attention.
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    if (isLast) {
      setFinished(true);
      requestAnimationFrame(() => headingRef.current?.focus());
    } else {
      goTo(stepIndex + 1);
    }
  }

  const fieldProps = { answers, errors, update };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Claim your prize</h1>
      </div>

      <div role="note" className="rounded-lg border border-dashed p-4 text-sm">
        Your answers stay on this device and are never sent to our server. Saving your progress is
        not available yet, so finish in one sitting.
      </div>

      {finished ? (
        <section className="flex flex-col gap-4">
          <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
            All questions answered
          </h2>
          <p className="text-sm">
            Downloading your completed documents is not available yet. Keep this page open, or come
            back when the organizers let you know it is ready.
          </p>
          <div>
            <Button type="button" variant="outline" onClick={() => setFinished(false)}>
              Review answers
            </Button>
          </div>
        </section>
      ) : (
        <>
          <ol className="flex gap-2" aria-label="Progress">
            {steps.map((id, index) => (
              <li
                key={id}
                aria-current={index === stepIndex ? "step" : undefined}
                className={cn(
                  "flex flex-1 flex-col gap-1.5 text-xs",
                  index <= stepIndex ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 rounded-full",
                    index <= stepIndex ? "bg-primary" : "bg-muted",
                  )}
                />
                {STEP_TITLES[id]}
              </li>
            ))}
          </ol>

          <form
            ref={formRef}
            noValidate
            className="flex flex-col gap-8"
            onSubmit={(event) => {
              event.preventDefault();
              next();
            }}
          >
            <div>
              <p className="text-sm text-muted-foreground">
                Step {stepIndex + 1} of {steps.length}
              </p>
              <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
                {STEP_TITLES[step]}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Answer every question unless it says optional.
              </p>
            </div>

            {attempted && Object.keys(errors).length > 0 && (
              <p role="alert" className="text-sm text-destructive">
                Some answers need attention before you continue.
              </p>
            )}

            {step === "details" && <DetailsStep {...fieldProps} />}
            {step === "tax" && <TaxStep {...fieldProps} />}
            {step === "signature" && <SignatureStep {...fieldProps} />}

            <div className="flex justify-between border-t pt-6">
              {stepIndex > 0 ? (
                <Button type="button" variant="outline" onClick={() => goTo(stepIndex - 1)}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit">{isLast ? "Finish" : "Next"}</Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
