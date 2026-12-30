// What the review page lists: every question the winner saw, with their answer written for reading.

import {
  type Answers,
  hasForeignGovernmentTies,
  type StepId,
  US_STATES,
  type YesNo,
} from "./answers";

export interface ReviewRow {
  label: string;
  value: string;
  /** Tax numbers, which the review page hides until the winner asks to see them. */
  sensitive?: boolean;
}

export interface ReviewSection {
  step: Exclude<StepId, "review">;
  groups: { title: string; rows: ReviewRow[] }[];
}

/** Shown for an optional question the winner left blank. */
export const NOT_ANSWERED = "Not answered";

/** "2000-01-31" becomes "January 31, 2000". */
export function readableDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match.map(Number);
  return new Date(year!, month! - 1, day).toLocaleDateString("en-US", { dateStyle: "long" });
}

function yesNo(value: YesNo) {
  return value === "yes" ? "Yes" : value === "no" ? "No" : NOT_ANSWERED;
}

function stateName(code: string) {
  return US_STATES.find(([abbreviation]) => abbreviation === code)?.[1] ?? code;
}

/** Hide all but the last four characters, such as "•••-••-6789". */
export function maskTaxNumber(value: string) {
  const trimmed = value.trim();
  let toHide = Math.max(trimmed.replace(/[\s-]/g, "").length - 4, 0);
  return trimmed.replace(/[^\s-]/g, (char) => (toHide-- > 0 ? "•" : char));
}

function row(label: string, value: string, sensitive?: boolean): ReviewRow {
  const shown = value.trim() || NOT_ANSWERED;
  return sensitive ? { label, value: shown, sensitive } : { label, value: shown };
}

function date(label: string, value: string) {
  return row(label, value && readableDate(value));
}

/** Whether the winner has a tax number, and the number if they do. */
function taxNumberRow(has: boolean, label: string, value: string) {
  return has ? row(label, value, true) : row(label, "Don't have one");
}

/** The answers on each page the winner sees, in the order the questions are asked. */
export function reviewSections(answers: Answers, steps: StepId[]): ReviewSection[] {
  const a = answers;
  const sections: ReviewSection[] = [];

  const details: ReviewSection = {
    step: "details",
    groups: [
      {
        title: "Name",
        rows: [
          row("First name", a.firstName),
          row("Last name", a.lastName),
          row("Middle name", a.middleName),
          row("Initials", a.initials),
        ],
      },
      {
        title: "About you",
        rows: [
          date("Date of birth", a.dateOfBirth),
          row("Andrew ID", a.andrewId),
          row("Email", a.email),
          row("Phone number", a.phone),
        ],
      },
      {
        title: "US address",
        rows: [
          row("Address line 1", a.addressLine1),
          row("Address line 2", a.addressLine2),
          row("City", a.city),
          row("State", stateName(a.state)),
          row("ZIP code", a.zip),
        ],
      },
    ],
  };
  if (a.hasMailingAddress) {
    details.groups.push({
      title: "Mailing address",
      rows: [
        row("Address line 1", a.mailingLine1),
        row("Address line 2", a.mailingLine2),
        row("City", a.mailingCity),
        row("State or province", a.mailingState),
        row("ZIP or postal code", a.mailingZip),
        row("Country", a.mailingCountry),
      ],
    });
  }
  const employment = [
    row("Have you been employed by CMU within the last six months?", yesNo(a.employedByCmu)),
  ];
  if (a.employedByCmu === "no") {
    employment.push(row("Are you currently employed?", yesNo(a.currentlyEmployed)));
    if (a.currentlyEmployed === "yes") employment.push(row("Who is your employer?", a.employer));
  }
  employment.push(row("Are you a US citizen or permanent resident?", yesNo(a.usCitizen)));
  if (a.usCitizen === "yes") employment.push(row("Social Security number", a.ssn, true));
  details.groups.push({ title: "Employment and citizenship", rows: employment });
  sections.push(details);

  if (steps.includes("tax")) {
    const immigration = [row("Has your tax residency ended?", yesNo(a.taxResidencyEnded))];
    if (a.taxResidencyEnded === "yes") {
      immigration.push(date("When did it end?", a.taxResidencyEndDate));
    }
    immigration.push(
      row("Purpose of visit", a.visitPurpose.replace(/^\d+ /, "")),
      row(
        "Immigration status",
        a.immigrationStatus === "Other" ? a.immigrationStatusOther : a.immigrationStatus,
      ),
      date("Immigration status start date", a.statusStartDate),
      date("Date of entry to the US", a.entryDate),
      date("Immigration status end date", a.statusEndDate),
    );
    const ties = [
      row(
        "Is your employer owned or controlled by an entity of a foreign government?",
        yesNo(a.employerForeignGovernment),
      ),
      row(
        "Are you or any members of your family officials of a foreign government?",
        yesNo(a.familyForeignOfficial),
      ),
    ];
    if (hasForeignGovernmentTies(a)) ties.push(row("Description", a.foreignGovernmentDescription));

    sections.push({
      step: "tax",
      groups: [
        {
          title: "Citizenship and residence",
          rows: [
            row("Country of citizenship", a.citizenshipCountry),
            row("Permanent residence street address", a.residenceStreet),
            row("City or town", a.residenceCity),
            row("State or province", a.residenceState),
            row("Postal code", a.residencePostalCode),
            row("Country", a.residenceCountry),
          ],
        },
        {
          title: "Tax identification",
          rows: [
            taxNumberRow(a.hasSsn, "Social Security number (SSN)", a.ssn),
            taxNumberRow(a.hasItin, "Individual taxpayer identification number (ITIN)", a.itin),
            taxNumberRow(a.hasFtin, "Foreign tax identification number (FTIN)", a.ftin),
          ],
        },
        {
          title: "Passport and visa",
          rows: [
            row("Passport issuing country", a.passportCountry),
            row("Passport number", a.passportNumber),
            date("Passport expiration date", a.passportExpiration),
            row("Visa number", a.visaNumber),
          ],
        },
        { title: "Immigration", rows: immigration },
        { title: "Foreign government ties", rows: ties },
      ],
    });
  }

  // The signature itself is drawn by the review page.
  sections.push({
    step: "signature",
    groups: [{ title: "Signature", rows: [date("Date", a.signatureDate)] }],
  });

  return sections;
}
