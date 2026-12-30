import { type ReactNode, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import {
  type Answers,
  type Errors,
  type TextField as TextKey,
  US_STATES,
  type YesNo,
  type YesNoField,
} from "./answers";

export interface FieldProps {
  answers: Answers;
  errors: Errors;
  update: <K extends keyof Answers>(field: K, value: Answers[K]) => void;
}

interface TextFieldProps extends FieldProps {
  field: TextKey;
  label: string;
  hint?: string;
  /** Marks the question "(optional)", or with other words in brackets, such as "ONLY if CMU student". */
  optional?: boolean | string;
  /**
   * Leave out the red asterisk on a required question, when one asterisk covers a whole group of
   * questions instead.
   */
  hideRequiredMark?: boolean;
  type?: "text" | "email" | "tel" | "date";
  autoComplete?: string;
  max?: string;
  className?: string;
}

/** The red asterisk on a required question. Screen readers hear "required" from the input. */
export function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-destructive">
      {" *"}
    </span>
  );
}

function FieldShell({
  id,
  label,
  hint,
  optional,
  hideRequiredMark,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string | undefined;
  optional?: boolean | string | undefined;
  hideRequiredMark?: boolean | undefined;
  error?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 text-sm", className)}>
      {/* The asterisk sits outside the label, so the question's name stays exactly its words. */}
      <div className={cn("font-medium", error && "text-destructive")}>
        <label htmlFor={id}>
          {label}
          {optional && (
            <span className="font-normal text-muted-foreground">
              {` (${typeof optional === "string" ? optional : "optional"})`}
            </span>
          )}
        </label>
        {!optional && !hideRequiredMark && <RequiredMark />}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-muted-foreground">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string) {
  const ids = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export function TextField({
  answers,
  errors,
  update,
  field,
  label,
  hint,
  optional,
  hideRequiredMark,
  type = "text",
  autoComplete,
  max,
  className,
}: TextFieldProps) {
  const id = useId();
  const error = errors[field];
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      optional={optional}
      hideRequiredMark={hideRequiredMark}
      error={error}
      className={className}
    >
      <Input
        id={id}
        type={type}
        value={answers[field]}
        max={max}
        autoComplete={autoComplete ?? "off"}
        aria-required={optional ? undefined : true}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(event) => update(field, event.target.value)}
      />
    </FieldShell>
  );
}

/** For numbers such as SSNs. Hidden on screen unless the winner chooses to show them. */
export function SensitiveField(
  props: Omit<TextFieldProps, "type" | "autoComplete"> & {
    /** "text" when letters are allowed too, as in some foreign tax numbers. */
    inputMode?: "numeric" | "text";
  },
) {
  const { answers, errors, update, field, label, hint, optional, hideRequiredMark, className } =
    props;
  const { inputMode = "numeric" } = props;
  const [visible, setVisible] = useState(false);
  const id = useId();
  const error = errors[field];
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      optional={optional}
      hideRequiredMark={hideRequiredMark}
      error={error}
      className={className}
    >
      <div className="flex gap-2">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          inputMode={inputMode}
          autoComplete="off"
          spellCheck={false}
          value={answers[field]}
          aria-required={optional ? undefined : true}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          onChange={(event) => update(field, event.target.value)}
        />
        <Button
          type="button"
          variant="outline"
          aria-pressed={visible}
          aria-label={`${visible ? "Hide" : "Show"} ${label}`}
          onClick={() => setVisible((shown) => !shown)}
        >
          {visible ? "Hide" : "Show"}
        </Button>
      </div>
    </FieldShell>
  );
}

/** A list to choose one answer from. Each choice is a value, or a value and the text shown. */
export function SelectField({
  answers,
  errors,
  update,
  field,
  label,
  placeholder,
  choices,
}: FieldProps & {
  field: TextKey;
  label: string;
  placeholder: string;
  choices: readonly (string | readonly [value: string, text: string])[];
}) {
  const id = useId();
  const error = errors[field];
  return (
    <FieldShell id={id} label={label} error={error}>
      <select
        id={id}
        value={answers[field]}
        autoComplete="off"
        aria-required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, undefined, error)}
        onChange={(event) => update(field, event.target.value)}
        className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
      >
        <option value="">{placeholder}</option>
        {choices.map((choice) => {
          const [value, text] = typeof choice === "string" ? [choice, choice] : choice;
          return (
            <option key={value} value={value}>
              {text}
            </option>
          );
        })}
      </select>
    </FieldShell>
  );
}

/** A box for a longer answer, several lines tall. */
export function TextAreaField({
  answers,
  errors,
  update,
  field,
  label,
  hint,
  className,
}: FieldProps & { field: TextKey; label: string; hint?: string; className?: string }) {
  const id = useId();
  const error = errors[field];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        rows={4}
        value={answers[field]}
        autoComplete="off"
        aria-required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(event) => update(field, event.target.value)}
        className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
      />
    </FieldShell>
  );
}

export function StateField(props: FieldProps & { field: TextKey; label: string }) {
  return <SelectField {...props} placeholder="Choose a state" choices={US_STATES} />;
}

type YesNoKey = YesNoField;

export function YesNoField({
  answers,
  errors,
  update,
  field,
  label,
}: FieldProps & { field: YesNoKey; label: string }) {
  const id = useId();
  const error = errors[field];
  return (
    <fieldset
      className="flex flex-col gap-1.5 text-sm"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend className={cn("mb-1.5 font-medium", error && "text-destructive")}>
        {label}
        <RequiredMark />
      </legend>
      {/* Framed in red when the question needs an answer. */}
      <div className={invalidFrame(Boolean(error), "flex gap-6")}>
        {(["yes", "no"] as const).map((choice) => (
          <label key={choice} className="flex items-center gap-2">
            <input
              type="radio"
              name={id}
              value={choice}
              checked={answers[field] === choice}
              onChange={() => update(field, choice satisfies YesNo)}
              className="size-4 accent-primary"
            />
            {choice === "yes" ? "Yes" : "No"}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/**
 * A box around choices, such as yes and no, that turns red when none is chosen. Its border is
 * invisible otherwise, so the choices do not move.
 */
export function invalidFrame(invalid: boolean, className?: string) {
  return cn(
    "-mx-3 w-fit rounded-lg border border-transparent px-3 py-2",
    invalid && "border-destructive bg-destructive/5",
    className,
  );
}

/** Groups related questions under a heading. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-3 text-base font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

/** A follow-up question, indented under the answer that led to it. */
export function FollowUp({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 border-l-2 pl-4">{children}</div>;
}
