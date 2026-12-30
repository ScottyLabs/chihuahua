import { today } from "./answers";
import {
  type FieldProps,
  FollowUp,
  Group,
  SensitiveField,
  StateField,
  TextField,
  YesNoField,
} from "./fields";

export function DetailsStep(props: FieldProps) {
  const { answers, update } = props;
  return (
    <div className="flex flex-col gap-8">
      <Group title="Name">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField {...props} field="firstName" label="First name" autoComplete="given-name" />
          <TextField {...props} field="lastName" label="Last name" autoComplete="family-name" />
          <TextField
            {...props}
            field="middleName"
            label="Middle name"
            hint="Only if it appears on your legal documents."
            optional
            autoComplete="additional-name"
          />
          {/* Line up with the middle name box, whose hint pushes it down. */}
          <TextField {...props} field="initials" label="Initials" className="sm:self-end" />
        </div>
      </Group>

      <Group title="About you">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            {...props}
            field="dateOfBirth"
            label="Date of birth"
            type="date"
            max={today()}
            autoComplete="bday"
          />
          <TextField {...props} field="andrewId" label="Andrew ID" optional="ONLY if CMU student" />
          <TextField {...props} field="email" label="Email" type="email" autoComplete="email" />
          <TextField {...props} field="phone" label="Phone number" type="tel" autoComplete="tel" />
        </div>
      </Group>

      <Group title="US address">
        <TextField
          {...props}
          field="addressLine1"
          label="Address line 1"
          autoComplete="address-line1"
        />
        <TextField
          {...props}
          field="addressLine2"
          label="Address line 2"
          optional
          autoComplete="address-line2"
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField {...props} field="city" label="City" autoComplete="address-level2" />
          <StateField {...props} field="state" label="State" />
          <TextField {...props} field="zip" label="ZIP code" autoComplete="postal-code" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={answers.hasMailingAddress}
            onChange={(event) => update("hasMailingAddress", event.target.checked)}
            className="size-4 accent-primary"
          />
          My mailing address is different
        </label>
      </Group>

      {answers.hasMailingAddress && (
        <Group title="Mailing address">
          <TextField {...props} field="mailingLine1" label="Address line 1" />
          <TextField {...props} field="mailingLine2" label="Address line 2" optional />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField {...props} field="mailingCity" label="City" />
            <TextField {...props} field="mailingState" label="State or province" optional />
            <TextField {...props} field="mailingZip" label="ZIP or postal code" optional />
            <TextField {...props} field="mailingCountry" label="Country" />
          </div>
        </Group>
      )}

      <Group title="Employment and citizenship">
        <YesNoField
          {...props}
          field="employedByCmu"
          label="Have you been employed by CMU within the last six months (for example, as a TA)?"
        />
        {answers.employedByCmu === "no" && (
          <FollowUp>
            <YesNoField {...props} field="currentlyEmployed" label="Are you currently employed?" />
            {answers.currentlyEmployed === "yes" && (
              <FollowUp>
                <TextField {...props} field="employer" label="Who is your employer?" />
              </FollowUp>
            )}
          </FollowUp>
        )}
        <YesNoField
          {...props}
          field="usCitizen"
          label="Are you a US citizen or permanent resident?"
        />
        {answers.usCitizen === "yes" && (
          <FollowUp>
            <SensitiveField
              {...props}
              field="ssn"
              label="Social Security number"
              className="max-w-xs"
            />
          </FollowUp>
        )}
      </Group>
    </div>
  );
}
