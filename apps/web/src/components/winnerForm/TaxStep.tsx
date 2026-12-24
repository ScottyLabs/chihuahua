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
  SelectField,
  SensitiveField,
  TextAreaField,
  TextField,
  YesNoField,
} from "./fields";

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
          <TextField {...props} field="residenceCity" label="City or town, state or province" />
          <TextField {...props} field="residencePostalCode" label="Postal code" optional />
        </div>
        <TextField {...props} field="residenceCountry" label="Country" />
      </Group>

      <Group title="Tax identification">
        <p className="text-sm text-muted-foreground">
          Enter &ldquo;N/A&rdquo; for any number you do not have.
        </p>
        <div className="grid gap-4 sm:max-w-sm">
          <SensitiveField
            {...props}
            field="ssn"
            label="Social Security number (SSN)"
            inputMode="text"
          />
          <SensitiveField
            {...props}
            field="itin"
            label="Individual taxpayer identification number (ITIN)"
            inputMode="text"
          />
          <SensitiveField
            {...props}
            field="ftin"
            label="Foreign tax identification number (FTIN)"
            inputMode="text"
          />
        </div>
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
