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
  optional?: boolean;
  type?: "text" | "email" | "tel" | "date";
  autoComplete?: string;
  max?: string;
  className?: string;
}

function FieldShell({
  id,
  label,
  hint,
  optional,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string | undefined;
  optional?: boolean | undefined;
  error?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5 text-sm", className)}>
      <label htmlFor={id} className="font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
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
      error={error}
      className={className}
    >
      <Input
        id={id}
        type={type}
        value={answers[field]}
        max={max}
        autoComplete={autoComplete ?? "off"}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(event) => update(field, event.target.value)}
      />
    </FieldShell>
  );
}

/** For numbers such as SSNs. Hidden on screen unless the winner chooses to show them. */
export function SensitiveField(props: Omit<TextFieldProps, "type" | "autoComplete">) {
  const { answers, errors, update, field, label, hint, optional, className } = props;
  const [visible, setVisible] = useState(false);
  const id = useId();
  const error = errors[field];
  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      optional={optional}
      error={error}
      className={className}
    >
      <div className="flex gap-2">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          value={answers[field]}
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

export function StateField({
  answers,
  errors,
  update,
  field,
  label,
}: FieldProps & { field: TextKey; label: string }) {
  const id = useId();
  const error = errors[field];
  return (
    <FieldShell id={id} label={label} error={error}>
      <select
        id={id}
        value={answers[field]}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, undefined, error)}
        onChange={(event) => update(field, event.target.value)}
        className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
      >
        <option value="">Choose a state</option>
        {US_STATES.map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

type YesNoKey = "employedByCmu" | "currentlyEmployed" | "usCitizen" | "taxResidencyEnded";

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
      <legend className="mb-1.5 font-medium">{label}</legend>
      <div className="flex gap-6">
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
