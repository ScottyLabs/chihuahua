import { type FieldProps, FollowUp, Group, SensitiveField, TextField, YesNoField } from "./fields";

export function TaxStep(props: FieldProps) {
  const { answers } = props;
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">
        These questions are for winners who are not US citizens and have not worked at CMU in the
        last six months.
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
        <p className="text-sm text-muted-foreground">Enter the numbers you have.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <SensitiveField {...props} field="ssn" label="Social Security number (SSN)" optional />
          <SensitiveField
            {...props}
            field="itin"
            label="Individual taxpayer identification number (ITIN)"
            optional
          />
          <SensitiveField
            {...props}
            field="ftin"
            label="Foreign tax identification number (FTIN)"
            optional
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
          <TextField {...props} field="visitPurpose" label="Purpose of visit" />
          <TextField {...props} field="immigrationStatus" label="Immigration status" />
          <TextField
            {...props}
            field="statusStartDate"
            label="Immigration status start date"
            type="date"
          />
          <TextField
            {...props}
            field="statusEndDate"
            label="Immigration status end date"
            hint="Leave blank if it has no end date."
            optional
            type="date"
          />
          <TextField {...props} field="entryDate" label="Date of entry to the US" type="date" />
        </div>
      </Group>
    </div>
  );
}
