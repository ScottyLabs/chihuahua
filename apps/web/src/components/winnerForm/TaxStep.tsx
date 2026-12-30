import { useId } from "react";

import { cn } from "@/lib/utils";

import {
  FCPA_GUIDANCE_URL,
  hasForeignGovernmentTies,
  IMMIGRATION_STATUSES,
  VISIT_PURPOSES,
} from "./answers";
import {
  type FieldProps,
  FollowUp,
  Group,
  invalidFrame,
  RequiredMark,
  SelectField,
  SensitiveField,
  TextAreaField,
  TextField,
  YesNoField,
} from "./fields";

const TAX_NUMBERS = [
  {
    has: "hasSsn",
    field: "ssn",
    question: "Do you have a Social Security number (SSN)?",
    label: "Social Security number (SSN)",
    inputMode: "numeric",
  },
  {
    has: "hasItin",
    field: "itin",
    question: "Do you have an individual taxpayer identification number (ITIN)?",
    label: "Individual taxpayer identification number (ITIN)",
    inputMode: "numeric",
  },
  {
    has: "hasFtin",
    field: "ftin",
    question: "Do you have a foreign tax identification number (FTIN)?",
    label: "Foreign tax identification number (FTIN)",
    inputMode: "text",
  },
] as const;

/** A checkbox for each tax number, which asks for the number once it is checked. */
function TaxNumbers(props: FieldProps) {
  const { answers, errors, update } = props;
  const error = errors.hasSsn;
  const errorId = useId();
  const headingId = useId();
  return (
    // One asterisk covers the whole group: at least one number, and each one that is checked.
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-4 text-sm">
      <div className="flex flex-col gap-1.5">
        <p id={headingId} className={cn("font-medium", error && "text-destructive")}>
          Which tax numbers do you have?
          <RequiredMark />
        </p>
        <p className="text-muted-foreground">Check each one you have. You need at least one.</p>
      </div>
      <div className={invalidFrame(Boolean(error), "flex w-auto flex-col gap-4")}>
        {TAX_NUMBERS.map(({ has, field, question, label, inputMode }) => (
          <div key={field} className="flex flex-col gap-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={answers[has]}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => update(has, event.target.checked)}
                className="size-4 accent-primary"
              />
              {question}
            </label>
            {answers[has] && (
              <FollowUp>
                <SensitiveField
                  {...props}
                  field={field}
                  label={label}
                  inputMode={inputMode}
                  hideRequiredMark
                  className="sm:max-w-sm"
                />
              </FollowUp>
            )}
          </div>
        ))}
      </div>
      {error && (
        <p id={errorId} className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function TaxStep(props: FieldProps) {
  const { answers } = props;
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">
        These questions are for winners who are not US citizens or permanent residents and have not
        worked at CMU in the last six months.
      </p>

      <Group title="Citizenship and residence">
        <TextField {...props} field="citizenshipCountry" label="Country of citizenship" />
        <TextField {...props} field="residenceStreet" label="Permanent residence street address" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField {...props} field="residenceCity" label="City or town" />
          <TextField {...props} field="residenceState" label="State or province" optional />
          <TextField {...props} field="residencePostalCode" label="Postal code" optional />
        </div>
        <TextField {...props} field="residenceCountry" label="Country" />
      </Group>

      <Group title="Tax identification">
        <TaxNumbers {...props} />
      </Group>

      <Group title="Passport and visa">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField {...props} field="passportCountry" label="Passport issuing country" />
          <TextField {...props} field="passportNumber" label="Passport number" />
          <TextField
            {...props}
            field="passportExpiration"
            label="Passport expiration date"
            type="date"
          />
          <TextField {...props} field="visaNumber" label="Visa number" optional />
        </div>
      </Group>

      <Group title="Immigration">
        <YesNoField {...props} field="taxResidencyEnded" label="Has your tax residency ended?" />
        {answers.taxResidencyEnded === "yes" && (
          <FollowUp>
            <TextField
              {...props}
              field="taxResidencyEndDate"
              label="When did it end?"
              type="date"
              className="max-w-xs"
            />
          </FollowUp>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            {...props}
            field="visitPurpose"
            label="Purpose of visit"
            placeholder="Choose a purpose"
            // Show "Teaching" for "03 Teaching".
            choices={VISIT_PURPOSES.map((purpose) => [purpose, purpose.replace(/^\d+ /, "")])}
          />
          <SelectField
            {...props}
            field="immigrationStatus"
            label="Immigration status"
            placeholder="Choose a status"
            choices={IMMIGRATION_STATUSES}
          />
          {answers.immigrationStatus === "Other" && (
            <TextField
              {...props}
              field="immigrationStatusOther"
              label="What is your immigration status?"
              className="sm:col-span-2"
            />
          )}
          <TextField
            {...props}
            field="statusStartDate"
            label="Immigration status start date"
            type="date"
          />
          <TextField {...props} field="entryDate" label="Date of entry to the US" type="date" />
          {/* Comes after the entry date so that it sits under the start date. */}
          <TextField
            {...props}
            field="statusEndDate"
            label="Immigration status end date"
            hint="Leave blank if it has no end date."
            optional
            type="date"
          />
        </div>
      </Group>

      <Group title="Foreign government ties">
        <p className="text-sm text-muted-foreground">
          CMU asks these questions to follow the US Foreign Corrupt Practices Act (FCPA). See{" "}
          <a
            href={FCPA_GUIDANCE_URL}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            CMU&rsquo;s FCPA guidance
          </a>{" "}
          for what counts.
        </p>
        <YesNoField
          {...props}
          field="employerForeignGovernment"
          label="Is your employer owned or controlled by an entity of a foreign government?"
        />
        <YesNoField
          {...props}
          field="familyForeignOfficial"
          label="Are you or any members of your family officials of a foreign government?"
        />
        {hasForeignGovernmentTies(answers) && (
          <FollowUp>
            <TextAreaField
              {...props}
              field="foreignGovernmentDescription"
              label="Please describe"
              hint="Name the government, and the employer or family member and their role."
            />
          </FollowUp>
        )}
      </Group>
    </div>
  );
}
