import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  type Answers,
  emptyAnswers,
  type Errors,
  STEP_TITLES,
  type StepId,
  validateStep,
  visibleSteps,
} from "@/components/winnerForm/answers";
import { DetailsStep } from "@/components/winnerForm/DetailsStep";
import { DownloadDocuments } from "@/components/winnerForm/DownloadDocuments";
import { ReviewStep } from "@/components/winnerForm/ReviewStep";
import { SaveLoadAnswers } from "@/components/winnerForm/SaveLoadAnswers";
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
 * `/form#invite=...`, whose invite browsers never send to a server. Answers are kept in this page's
 * memory. Winners can save them to a password-protected file and load it again later.
 */
function WinnerFormPage() {
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [errors, setErrors] = useState<Errors>({});
  const [attempted, setAttempted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [started, setStarted] = useState(false);
  // Set when the winner goes back from the review page to change an answer.
  const [editingFromReview, setEditingFromReview] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const steps = visibleSteps(answers);
  const step = steps[Math.min(stepIndex, steps.length - 1)] ?? "details";
  const isLast = stepIndex >= steps.length - 1;
  const reviewIndex = steps.indexOf("review");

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

  /** Replace the answers with ones loaded from a saved file, and start again from page 1. */
  function load(loaded: Answers) {
    setAnswers(loaded);
    setStarted(true);
    setFinished(false);
    setEditingFromReview(false);
    goTo(0);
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
    } else if (editingFromReview) {
      // A changed answer can add a page, such as the tax page. Fill that in before the review.
      const unfinished = steps.findIndex(
        (id, index) => index < reviewIndex && Object.keys(validateStep(id, answers)).length > 0,
      );
      if (unfinished === -1) setEditingFromReview(false);
      goTo(unfinished === -1 ? reviewIndex : unfinished);
    } else {
      goTo(stepIndex + 1);
    }
  }

  /** Go from the review page to another page to change its answers. */
  function edit(target: StepId) {
    setEditingFromReview(true);
    goTo(steps.indexOf(target));
  }

  const fieldProps = { answers, errors, update };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Claim your prize</h1>
        <SaveLoadAnswers answers={answers} onLoad={load} />
      </div>

      <div role="note" className="rounded-lg border border-dashed p-4 text-sm">
        Your answers stay on this device and are never sent to our server. To continue later, use
        &ldquo;Save answers&rdquo; to keep a password-protected copy, then &ldquo;Load
        answers&rdquo; when you return.
      </div>

      {finished ? (
        <section className="flex flex-col gap-4">
          <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
            All questions answered
          </h2>
          <p className="text-sm">
            Download your completed documents, then email them to the organizers. They are made on
            this device and never sent to our server.
          </p>
          <DownloadDocuments answers={answers} />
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
            </div>

            {attempted && Object.keys(errors).length > 0 && (
              <p role="alert" className="text-sm text-destructive">
                Some answers need attention before you continue.
              </p>
            )}

            {step === "details" && <DetailsStep {...fieldProps} />}
            {step === "tax" && <TaxStep {...fieldProps} />}
            {step === "signature" && <SignatureStep {...fieldProps} />}
            {step === "review" && <ReviewStep answers={answers} steps={steps} onEdit={edit} />}

            <div className="flex justify-between border-t pt-6">
              {stepIndex > 0 ? (
                <Button type="button" variant="outline" onClick={() => goTo(stepIndex - 1)}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button type="submit">
                {isLast ? "Finish" : editingFromReview ? "Back to review" : "Next"}
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
